import json
from pathlib import Path
from types import SimpleNamespace

import fitz
from fastapi.testclient import TestClient
import pytest

from app.ai import llm
from app.ai.rag import ingest as rag_ingest
from app.ai.rag import search as rag_search
from app.config import get_settings
from app.models.knowledge_chunk import KnowledgeChunk
from app.storage import local as local_storage_mod
from app.storage import supabase as supabase_storage_mod


def _login(client: TestClient, email: str, password: str) -> str:
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return res.json()["token"]


def _headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _make_pdf(path: Path, pages: list[str]) -> Path:
    doc = fitz.open()
    for text in pages:
        page = doc.new_page()
        page.insert_text((72, 72), text, fontsize=10)
    doc.save(str(path))
    doc.close()
    return path


def test_option1_extract_product_create_versioning_and_pgvector_isolation(
    client: TestClient,
    db_session,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    s = get_settings()
    monkeypatch.setattr(s, "RETRIEVER_BACKEND", "real")
    monkeypatch.setattr(s, "UPLOAD_DIR", str(tmp_path / "uploads"))
    monkeypatch.setattr(s, "RETRIEVAL_MIN_SCORE", 0.35)

    admin_headers = _headers(_login(client, "admin@demo.com", "demo1234"))
    dist_headers = _headers(_login(client, "distributor@demo.com", "demo1234"))

    aquapure_pdf = _make_pdf(
        tmp_path / "aquapure_v1.pdf",
        [
            (
                "AquaPure W-20 Laboratory Water Purifier — Operator Manual\n"
                "Manufacturer: Biorad Medisys\n"
                "Document ID: BM-APW20-MAN-04\n"
                "2. Specifications\n"
                "Output Flow Rate: 18.5 litres per hour\n"
                "Tank Capacity: 24 litres\n"
                "Power Supply Voltage: 230 V AC, 50 Hz\n"
                "Operating Temperature Range: 10C to 32C\n"
            ),
            (
                "3. Installation\n"
                "1. Position the chassis on a level benchtop with 15 cm rear clearance.\n"
                "2. Connect feedwater tubing to INLET-A.\n"
                "3. Route drain tubing from DRAIN-B with 25 mm air gap.\n"
                "4. Filter Replacement\n"
                "Replace purification cartridge BM-CART-940X every 180 days or after 3,600 litres, whichever occurs first.\n"
                "5. Troubleshooting\n"
                "W-103: Product water resistivity dropped below 15.0 megohm-centimeters. Replace BM-CART-940X and flush 5 litres.\n"
            ),
        ],
    )

    # 1. Gemini product extraction returns editable metadata without inventing missing values
    monkeypatch.setattr(
        llm,
        "extract_product_from_text",
        lambda text, file_name=None: {
            "name": "AquaPure W-20 Laboratory Water Purifier",
            "model_number": "W-20",
            "manufacturer": "Biorad Medisys",
            "sku": "BM-APW20",
            "category": "Water Purification Systems",
            "description": "Benchtop reverse-osmosis and deionization system.",
            "specs": [{"label": "Output Flow Rate", "value": "18.5 litres per hour"}],
        },
    )
    ext_res = client.post(
        "/api/admin/knowledge/extract-product",
        files={"file": ("AquaPure_v1.pdf", aquapure_pdf.read_bytes(), "application/pdf")},
        headers=admin_headers,
    )
    assert ext_res.status_code == 200, ext_res.text
    ext_body = ext_res.json()
    assert ext_body["extracted"]["name"] == "AquaPure W-20 Laboratory Water Purifier"
    assert ext_body["extracted"]["model_number"] == "W-20"
    assert ext_body["page_count"] == 2

    # 2. Admin confirms product creation
    prod_res = client.post(
        "/api/products",
        json={
            "name": ext_body["extracted"]["name"],
            "sku": "BM-APW20-TEST",
            "model_number": "W-20",
            "manufacturer": "Biorad Medisys",
            "category": ext_body["extracted"]["category"],
            "description": ext_body["extracted"]["description"],
            "specs": ext_body["extracted"]["specs"],
        },
        headers=admin_headers,
    )
    assert prod_res.status_code == 201, prod_res.text
    aquapure_id = prod_res.json()["id"]

    # Create a second unrelated product manual in Chroma to verify strict isolation
    other_pdf = _make_pdf(
        tmp_path / "other.pdf",
        ["1. Specifications\nOutput Flow Rate: 999 litres per hour on Omega Scanner X90.\n"],
    )
    other_prod = client.post(
        "/api/products",
        json={"name": "Omega Scanner X90", "sku": "OMG-90", "category": "Imaging", "description": "Imaging unit"},
        headers=admin_headers,
    ).json()

    up_other = client.post(
        "/api/admin/knowledge",
        files={"file": ("Omega.pdf", other_pdf.read_bytes(), "application/pdf")},
        data={"product_id": other_prod["id"], "title": "Omega X90 Manual", "version": "v1.0", "document_type": "Operator Manual"},
        headers=admin_headers,
    )
    assert up_other.status_code == 201, up_other.text

    # 3. Upload AquaPure v1.0 Operator Manual
    up_v1 = client.post(
        "/api/admin/knowledge",
        files={"file": ("AquaPure_v1.pdf", aquapure_pdf.read_bytes(), "application/pdf")},
        data={
            "product_id": aquapure_id,
            "title": "AquaPure W-20 Operator Manual",
            "version": "v1.0",
            "document_type": "Operator Manual",
        },
        headers=admin_headers,
    )
    assert up_v1.status_code == 201, up_v1.text
    v1_id = up_v1.json()["id"]

    v1_row = client.get(f"/api/admin/knowledge/{v1_id}", headers=admin_headers).json()
    assert v1_row["status"] == "indexed"
    assert v1_row["chunk_count"] > 0
    assert v1_row["is_active"] is True

    # Verify required pgvector chunk metadata & idempotent reindex (chunk count unchanged)
    v1_chunks = db_session.query(KnowledgeChunk).filter_by(document_id=v1_id).all()
    assert len(v1_chunks) == v1_row["chunk_count"]
    sample_chunk = v1_chunks[0]
    assert sample_chunk.chunk_id
    assert sample_chunk.product_id == aquapure_id
    assert sample_chunk.product_name == "AquaPure W-20 Laboratory Water Purifier"
    assert sample_chunk.document_id == v1_id
    assert sample_chunk.document_name == "AquaPure W-20 Operator Manual"
    assert sample_chunk.document_version == "v1.0"
    assert sample_chunk.page_number >= 1
    assert sample_chunk.section_heading
    assert sample_chunk.active_status is True
    assert len(sample_chunk.embedding) == 384

    reidx = client.post(f"/api/admin/knowledge/{v1_id}/reindex", headers=admin_headers)
    assert reidx.status_code == 200
    assert db_session.query(KnowledgeChunk).filter_by(document_id=v1_id).count() == v1_row["chunk_count"]

    # 4. Upload v2.0 + Supplementary Guide without overwriting v1.0
    v2_pdf = _make_pdf(
        tmp_path / "aquapure_v2.pdf",
        ["2. Specifications\nOutput Flow Rate: 18.5 litres per hour (v2 calibrated).\n"],
    )
    supp_pdf = _make_pdf(
        tmp_path / "aquapure_supp.pdf",
        ["Troubleshooting Supplement\nError W-103 indicates resistivity below 15.0 megohm-centimeters.\n"],
    )
    v2_id = client.post(
        "/api/admin/knowledge",
        files={"file": ("AquaPure_v2.pdf", v2_pdf.read_bytes(), "application/pdf")},
        data={
            "product_id": aquapure_id,
            "title": "AquaPure W-20 Operator Manual",
            "version": "v2.0",
            "document_type": "Operator Manual",
        },
        headers=admin_headers,
    ).json()["id"]
    supp_id = client.post(
        "/api/admin/knowledge",
        files={"file": ("AquaPure_supp.pdf", supp_pdf.read_bytes(), "application/pdf")},
        data={
            "product_id": aquapure_id,
            "title": "Troubleshooting Supplement",
            "version": "v1.0",
            "document_type": "Troubleshooting Guide",
        },
        headers=admin_headers,
    ).json()["id"]

    # Both versions and supplement exist in DB
    kb_res = client.get("/api/admin/knowledge", headers=admin_headers).json()
    assert kb_res["stats"]["indexed_documents"] >= 4
    doc_ids = {item["id"] for item in kb_res["items"]}
    assert {v1_id, v2_id, supp_id}.issubset(doc_ids)

    # 5. Deactivate v1.0 -> excluded from search, while v2.0 & supplement remain active
    deact = client.patch(f"/api/admin/knowledge/{v1_id}/status", json={"is_active": False}, headers=admin_headers)
    assert deact.status_code == 200
    assert deact.json()["is_active"] is False

    hits = rag_search.search("What is the output flow rate?", k=6, product_id=aquapure_id, active_only=True)
    assert len(hits) >= 1
    assert all(h["product_id"] == aquapure_id for h in hits)
    assert all(h["doc_id"] != v1_id for h in hits)

    # Reactivate v1.0 and verify scoped chat retrieves strictly AquaPure W-20
    client.patch(f"/api/admin/knowledge/{v1_id}/status", json={"is_active": True}, headers=admin_headers)
    monkeypatch.setattr(
        llm,
        "generate_answer",
        lambda q, chunks, history=None, product_name=None: llm.GeneratedAnswer(
            f"Scoped to {product_name}: 18.5 litres per hour.", used_fallback=False
        ),
    )
    chat_res = client.post(
        "/api/chat/query",
        json={"question": "What is the output flow rate?", "product_id": aquapure_id},
        headers=dist_headers,
    )
    assert chat_res.status_code == 200, chat_res.text
    chat_body = chat_res.json()
    assert chat_body["product_id"] == aquapure_id
    assert all(s["product_id"] == aquapure_id for s in chat_body["sources"])

    # Distributor can download active manual; deleting v1 removes only v1 vectors
    dl = client.get(
        f"/api/products/{aquapure_id}/manuals/{v1_id}/download",
        headers=dist_headers,
    )
    assert dl.status_code == 200
    client.delete(f"/api/admin/knowledge/{v1_id}", headers=admin_headers)
    assert db_session.query(KnowledgeChunk).filter_by(document_id=v1_id).count() == 0
    assert db_session.query(KnowledgeChunk).filter_by(document_id=v2_id).count() > 0
    assert db_session.query(KnowledgeChunk).filter_by(document_id=up_other.json()["id"]).count() > 0


def test_product_video_upload_supabase_and_local_streaming_rbac(
    client: TestClient,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    s = get_settings()
    monkeypatch.setattr(s, "UPLOAD_DIR", str(tmp_path / "uploads"))

    admin_headers = _headers(_login(client, "admin@demo.com", "demo1234"))
    dist_headers = _headers(_login(client, "distributor@demo.com", "demo1234"))

    prod = client.get("/api/products", headers=admin_headers).json()["items"][0]
    pid = prod["id"]

    # Fake MP4 bytes containing ISO BMFF 'ftyp' header
    valid_mp4 = b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom" + b"\x00" * 64

    # 1. Invalid extension or magic bytes rejected with 415
    bad_ext = client.post(
        f"/api/admin/products/{pid}/video",
        files={"file": ("notes.txt", b"hello", "text/plain")},
        headers=admin_headers,
    )
    assert bad_ext.status_code == 415
    bad_magic = client.post(
        f"/api/admin/products/{pid}/video",
        files={"file": ("fake.mp4", b"not-a-real-mp4-header", "video/mp4")},
        headers=admin_headers,
    )
    assert bad_magic.status_code == 415

    # 2. Distributor cannot upload or delete videos (403)
    assert (
        client.post(
            f"/api/admin/products/{pid}/video",
            files={"file": ("demo.mp4", valid_mp4, "video/mp4")},
            headers=dist_headers,
        ).status_code
        == 403
    )
    assert client.delete(f"/api/admin/products/{pid}/video", headers=dist_headers).status_code == 403

    # 3. Local video upload -> playback URL -> HTTP 206 Range streaming
    monkeypatch.setattr(s, "SUPABASE_URL", "")
    monkeypatch.setattr(s, "SUPABASE_SERVICE_ROLE_KEY", "")
    up_local = client.post(
        f"/api/admin/products/{pid}/video",
        files={"file": ("training_intro.mp4", valid_mp4, "video/mp4")},
        headers=admin_headers,
    )
    assert up_local.status_code == 200, up_local.text
    vid_data = up_local.json()
    assert vid_data["storage_backend"] == "local"
    assert vid_data["playback_url"].startswith(f"/api/files/videos/{pid}/")

    dist_prod = client.get(f"/api/products/{pid}", headers=dist_headers).json()
    assert dist_prod["video"]["original_filename"] == "training_intro.mp4"

    stream = client.get(
        vid_data["playback_url"],
        headers={**dist_headers, "Range": "bytes=0-15"},
    )
    assert stream.status_code == 206
    assert stream.headers["content-range"].startswith("bytes 0-15/")
    assert len(stream.content) == 16

    # 4. Supabase Storage upload, signed URL, and delete with mocked httpx calls
    monkeypatch.setattr(s, "SUPABASE_URL", "https://demo-project.supabase.co")
    monkeypatch.setattr(s, "SUPABASE_SERVICE_ROLE_KEY", "sb-secret-test-token")
    monkeypatch.setattr(s, "SUPABASE_VIDEO_BUCKET", "product-videos")

    calls: list[tuple[str, str]] = []

    class MockHttpxClient:
        def __init__(self, *args, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def post(self, url, content=None, json=None, headers=None):
            calls.append(("POST", url))
            if "/object/sign/" in url:
                return SimpleNamespace(
                    status_code=200,
                    json=lambda: {"signedURL": "/object/sign/product-videos/test.mp4?token=signed123"},
                )
            return SimpleNamespace(status_code=200, json=lambda: {"Key": "ok"})

        def request(self, method, url, json=None, headers=None):
            calls.append((method, url))
            return SimpleNamespace(status_code=200, json=lambda: [])

    monkeypatch.setattr(supabase_storage_mod.httpx, "Client", MockHttpxClient)

    up_sb = client.post(
        f"/api/admin/products/{pid}/video",
        files={"file": ("training_supabase.mp4", valid_mp4, "video/mp4")},
        headers=admin_headers,
    )
    assert up_sb.status_code == 200, up_sb.text
    sb_body = up_sb.json()
    assert sb_body["storage_backend"] == "supabase"
    assert "signed123" in sb_body["playback_url"]
    assert "sb-secret-test-token" not in sb_body["playback_url"]

    del_res = client.delete(f"/api/admin/products/{pid}/video", headers=admin_headers)
    assert del_res.status_code == 200
    assert any(method == "DELETE" for method, _ in calls)

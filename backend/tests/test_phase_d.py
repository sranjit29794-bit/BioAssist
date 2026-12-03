from pathlib import Path
from fastapi.testclient import TestClient
import pytest
from sqlalchemy.orm import Session

from app.ai import ocr, retriever
from app.models.knowledge import KnowledgeDocument
from app.models.product import Product
from app.services import knowledge_service


def _login(client: TestClient, email: str, password: str) -> str:
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return res.json()["token"]


def _headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_must_change_password_and_role_guards_on_phase_d_routes(
    client: TestClient,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr("app.storage.settings.UPLOAD_DIR", str(tmp_path))
    pw_headers = _headers(_login(client, "newdistributor@demo.com", "temp1234"))
    dist_headers = _headers(_login(client, "distributor@demo.com", "demo1234"))

    for method, path in (
        ("GET", "/api/documents"),
        ("GET", "/api/documents/some-id"),
        ("POST", "/api/documents/upload"),
        ("POST", "/api/documents/analyse"),
        ("GET", "/api/admin/knowledge"),
        ("DELETE", "/api/admin/knowledge/some-id"),
    ):
        res = client.request(method, path, headers=pw_headers)
        assert res.status_code == 403
        assert res.json()["detail"] == "password_change_required"

    # DISTRIBUTOR receives 403 on all /api/admin/knowledge endpoints
    assert client.get("/api/admin/knowledge", headers=dist_headers).status_code == 403
    assert client.get("/api/admin/knowledge/fake", headers=dist_headers).status_code == 403
    assert (
        client.post(
            "/api/admin/knowledge",
            data={"product_id": "x", "title": "T", "version": "v1"},
            files={"file": ("m.pdf", b"%PDF-1.4\n", "application/pdf")},
            headers=dist_headers,
        ).status_code
        == 403
    )
    assert client.delete("/api/admin/knowledge/fake", headers=dist_headers).status_code == 403


def test_manual_upload_lifecycle_magic_bytes_size_and_delete(
    client: TestClient,
    db_session: Session,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr("app.storage.settings.UPLOAD_DIR", str(tmp_path))
    monkeypatch.setattr(retriever, "ingest_manual", lambda doc_id, fp, title, prod: 36)

    admin_headers = _headers(_login(client, "admin@demo.com", "demo1234"))
    dist_headers = _headers(_login(client, "distributor@demo.com", "demo1234"))
    product = db_session.query(Product).first()
    assert product is not None

    # Non-PDF extension rejected with 415
    bad_ext = client.post(
        "/api/admin/knowledge",
        data={"product_id": product.id, "title": "Bad", "version": "v1.0"},
        files={"file": ("photo.png", b"\x89PNG\r\n\x1a\n", "image/png")},
        headers=admin_headers,
    )
    assert bad_ext.status_code == 415

    # Wrong magic bytes disguised as .pdf rejected with 415
    bad_magic = client.post(
        "/api/admin/knowledge",
        data={"product_id": product.id, "title": "Spoofed", "version": "v1.0"},
        files={"file": ("fake.pdf", b"NOTAPDF_HELLO", "application/pdf")},
        headers=admin_headers,
    )
    assert bad_magic.status_code == 415

    # Over 10 MB rejected with 413
    too_big = client.post(
        "/api/admin/knowledge",
        data={"product_id": product.id, "title": "Huge", "version": "v1.0"},
        files={"file": ("huge.pdf", b"%PDF-1.4\n" + (b"0" * (10 * 1024 * 1024)), "application/pdf")},
        headers=admin_headers,
    )
    assert too_big.status_code == 413

    # Valid upload -> immediate response has status "uploaded", BackgroundTask advances to "indexed"
    res = client.post(
        "/api/admin/knowledge",
        data={"product_id": product.id, "title": "Traversal Test", "version": "v2.0"},
        files={"file": ("../../etc/passwd_manual.pdf", b"%PDF-1.4\nhello", "application/pdf")},
        headers=admin_headers,
    )
    assert res.status_code == 201, res.text
    created = res.json()
    assert created["status"] == "uploaded"
    assert ".." not in created["stored_name"]

    # FastAPI TestClient executes BackgroundTasks before returning; polling GET shows "indexed" + chunk_count
    fetched = client.get(f"/api/admin/knowledge/{created['id']}", headers=admin_headers)
    assert fetched.status_code == 200
    assert fetched.json()["status"] == "indexed"
    assert fetched.json()["chunk_count"] == 36
    assert fetched.json()["chunks"] == 36

    # Manual file URL enforces ADMIN only
    assert client.get(fetched.json()["url"], headers=dist_headers).status_code == 403
    assert client.get(fetched.json()["url"], headers=admin_headers).status_code == 200

    # Delete calls delete_manual, removes DB row & file
    deleted_calls: list[str] = []
    monkeypatch.setattr(retriever, "delete_manual", lambda did: deleted_calls.append(did))

    stored_path = tmp_path / "manuals" / created["id"] / created["stored_name"]
    assert stored_path.is_file()

    del_res = client.delete(f"/api/admin/knowledge/{created['id']}", headers=admin_headers)
    assert del_res.status_code == 200
    assert deleted_calls == [created["id"]]
    assert not stored_path.exists()
    assert client.get(f"/api/admin/knowledge/{created['id']}", headers=admin_headers).status_code == 404


def test_manual_ingestion_failure_and_startup_recovery(
    client: TestClient,
    db_session: Session,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr("app.storage.settings.UPLOAD_DIR", str(tmp_path))

    def _boom(*_args, **_kwargs):
        raise RuntimeError("corrupt xref table at offset 42")

    monkeypatch.setattr(retriever, "ingest_manual", _boom)

    admin_headers = _headers(_login(client, "admin@demo.com", "demo1234"))
    product = db_session.query(Product).first()

    res = client.post(
        "/api/admin/knowledge",
        data={"product_id": product.id, "title": "Failing Manual", "version": "v1.0"},
        files={"file": ("broken.pdf", b"%PDF-1.4\nbad", "application/pdf")},
        headers=admin_headers,
    )
    assert res.status_code == 201
    doc_id = res.json()["id"]

    after = client.get(f"/api/admin/knowledge/{doc_id}", headers=admin_headers).json()
    assert after["status"] == "failed"
    assert "RuntimeError" in after["error"]
    assert "Traceback" not in after["error"]

    # Simulate row stuck in "processing" on startup restart recovery
    row = db_session.get(KnowledgeDocument, doc_id)
    row.status = "processing"
    row.error = None
    db_session.commit()

    recovered = knowledge_service.mark_interrupted_jobs_failed(bind_engine=db_session.get_bind())
    assert recovered == 1
    db_session.refresh(row)
    assert row.status == "failed"
    assert row.error == "Interrupted by restart"


def test_documents_validation_all_types_isolation_and_markers(
    client: TestClient,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr("app.storage.settings.UPLOAD_DIR", str(tmp_path))

    dist_headers = _headers(_login(client, "distributor@demo.com", "demo1234"))
    kaveri_headers = _headers(_login(client, "kaveri@demo.com", "demo1234"))
    admin_headers = _headers(_login(client, "admin@demo.com", "demo1234"))

    # Unknown doc_type -> 422
    bad_type = client.post(
        "/api/documents/upload",
        data={"doc_type": "Passport"},
        files={"file": ("id.pdf", b"%PDF-1.4\nx", "application/pdf")},
        headers=dist_headers,
    )
    assert bad_type.status_code == 422

    # Wrong magic bytes disguised as PNG -> 415
    bad_png = client.post(
        "/api/documents/analyse",
        data={"doc_type": "KYC Form"},
        files={"file": ("kyc_complete.png", b"NOT_PNG", "image/png")},
        headers=dist_headers,
    )
    assert bad_png.status_code == 415

    # All 4 doc types work cleanly; test both "complete" and "incomplete" filenames (including JPG/PNG magic bytes)
    cases = [
        ("GST Certificate", "my_gst_complete.pdf", b"%PDF-1.4\ngst", "application/pdf", "complete", 0),
        ("Trade License", "trade_incomplete.jpg", b"\xff\xd8\xff\xe0jpg", "image/jpeg", "incomplete", 2),
        ("KYC Form", "kyc_incomplete.png", b"\x89PNG\r\n\x1a\npng", "image/png", "incomplete", 2),
        ("Agreement", "../../evil_agreement_complete.pdf", b"%PDF-1.4\nagreement", "application/pdf", "complete", 0),
    ]

    uploaded_ids: list[tuple[str, str]] = []
    for dtype, fname, raw_bytes, mime, exp_status, exp_missing in cases:
        res = client.post(
            "/api/documents/analyse",
            data={"doc_type": dtype},
            files={"file": (fname, raw_bytes, mime)},
            headers=dist_headers,
        )
        assert res.status_code == 201, res.text
        body = res.json()
        assert body["status"] == exp_status
        assert len(body["missing_fields"]) == exp_missing
        assert len(body["fields"]) == len(ocr.MANDATORY_FIELDS[dtype])
        assert sum(1 for f in body["fields"] if not f["found"]) == exp_missing
        assert ".." not in body["name"]
        uploaded_ids.append((body["id"], body["url"]))

    # Ownership: owner sees docs & downloads file; other distributor gets 404 on doc & 403 on file; admin can download file
    doc_id, file_url = uploaded_ids[0]
    assert client.get(f"/api/documents/{doc_id}", headers=dist_headers).status_code == 200
    assert client.get(f"/api/documents/{doc_id}", headers=kaveri_headers).status_code == 404
    assert client.get(file_url, headers=dist_headers).status_code == 200
    assert client.get(file_url, headers=admin_headers).status_code == 200
    assert client.get(file_url, headers=kaveri_headers).status_code == 403

    # History newest first
    hist = client.get("/api/documents", headers=dist_headers)
    assert hist.status_code == 200
    assert hist.json()["items"][0]["doc_type"] == "Agreement"

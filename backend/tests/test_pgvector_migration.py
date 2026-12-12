"""Tests for pgvector retrieval, duplicate prevention, migration script, and startup integrity checks."""

from __future__ import annotations

import math
import os
from pathlib import Path

import fitz
import pytest
from sqlalchemy.orm import Session

from app.ai import retriever
from app.ai.rag import ingest as rag_ingest
from app.ai.rag import search as rag_search
from app.config import get_settings
from app.models.knowledge import KnowledgeDocument
from app.models.knowledge_chunk import EMBEDDING_DIM, KnowledgeChunk
from app.models.product import Product
from app.services import knowledge_service
from scripts.migrate_chroma_to_pgvector import migrate_chroma_collection_to_pgvector


def _make_pdf(path: Path, pages: list[str]) -> Path:
    doc = fitz.open()
    for text in pages:
        page = doc.new_page()
        page.insert_text((72, 72), text, fontsize=10)
    doc.save(str(path))
    doc.close()
    return path


class _Normalized384Embedder:
    """Fast deterministic 384-d unit-normalized embedder matching all-MiniLM-L6-v2 dimensions."""

    _TOPICS = (
        "aquapure", "w-20", "18.5", "flow", "rate", "litres",
        "installation", "inlet-a", "drain-b", "benchtop",
        "cartridge", "bm-cart-940x", "180", "days", "3,600",
        "w-103", "resistivity", "flush", "troubleshooting",
        "novascan", "xr-200", "calibration", "xray", "detector",
        "wifi", "bluetooth", "unsupported",
    )

    def encode(self, texts, **_kwargs):
        out = []
        for text in texts:
            lowered = str(text or "").lower()
            vec = [0.0] * EMBEDDING_DIM
            for idx, term in enumerate(self._TOPICS):
                if term in lowered:
                    vec[idx] = 1.0
            if not any(vec):
                vec[EMBEDDING_DIM - 1] = 1.0
            norm = math.sqrt(sum(v * v for v in vec)) or 1.0
            out.append([v / norm for v in vec])
        return out


class _FakeLegacyCollection:
    """Lightweight in-memory stand-in for a legacy Chroma collection (no chromadb dependency required)."""

    def __init__(self, rows: list[dict]):
        self._rows = rows

    def count(self) -> int:
        return len(self._rows)

    def get(self, include=None):
        return {
            "ids": [r["id"] for r in self._rows],
            "documents": [r["document"] for r in self._rows],
            "metadatas": [r["metadata"] for r in self._rows],
            "embeddings": [r["embedding"] for r in self._rows],
        }


def test_migration_script_idempotency_duplicates_and_failed_reporting(
    db_session: Session,
) -> None:
    prod = Product(
        sku="APW20-MIG",
        name="AquaPure W-20 Laboratory Water Purifier",
        category="Water Purification Systems",
        status="active",
        description="Purifier",
        specs=[],
    )
    db_session.add(prod)
    db_session.flush()

    doc = KnowledgeDocument(
        product_id=prod.id,
        title="AquaPure Operator Manual",
        version="v1.0",
        file_path="manuals/test/aquapure.pdf",
        status="indexed",
        is_active=True,
        chunk_count=2,
    )
    db_session.add(doc)
    db_session.commit()

    vec = [1.0 / math.sqrt(EMBEDDING_DIM)] * EMBEDDING_DIM
    fake_col = _FakeLegacyCollection(
        [
            {
                "id": f"{doc.id}:1:0",
                "document": "Output Flow Rate: 18.5 litres per hour.",
                "metadata": {
                    "document_id": doc.id,
                    "product_id": prod.id,
                    "page_number": 1,
                    "chunk_index": 0,
                    "section_heading": "2. Specifications",
                },
                "embedding": vec,
            },
            {
                "id": f"{doc.id}:2:1",
                "document": "Replace cartridge BM-CART-940X every 180 days or 3,600 litres.",
                "metadata": {
                    "document_id": doc.id,
                    "product_id": prod.id,
                    "page_number": 2,
                    "chunk_index": 1,
                    "section_heading": "4. Maintenance",
                },
                "embedding": vec,
            },
            # Duplicate page/index inside source should be deduplicated
            {
                "id": f"{doc.id}:2:1:dup",
                "document": "Duplicate chunk",
                "metadata": {
                    "document_id": doc.id,
                    "product_id": prod.id,
                    "page_number": 2,
                    "chunk_index": 1,
                },
                "embedding": vec,
            },
            # Orphaned entry without parent knowledge_documents row -> reported failed
            {
                "id": "orphan-doc-id:1:0",
                "document": "Orphan chunk text",
                "metadata": {
                    "document_id": "orphan-doc-id",
                    "document_name": "Orphan Manual",
                    "product_id": "missing-prod-id",
                    "page_number": 1,
                    "chunk_index": 0,
                },
                "embedding": vec,
            },
        ]
    )

    first = migrate_chroma_collection_to_pgvector(db_session, collection=fake_col)
    assert first["total_chroma_chunks"] == 4
    assert first["documents_migrated"] == 1
    assert first["chunks_migrated"] == 2
    assert len(first["failed_records"]) == 1
    assert first["failed_records"][0]["document_id"] == "orphan-doc-id"

    retry = migrate_chroma_collection_to_pgvector(db_session, collection=fake_col)
    assert retry["documents_migrated"] == 0
    assert retry["documents_skipped_unchanged"] == 1
    assert db_session.query(KnowledgeChunk).filter_by(document_id=doc.id).count() == 2


def test_pgvector_retrieval_product_isolation_and_abstention(
    db_session: Session,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    s = get_settings()
    monkeypatch.setattr(s, "RETRIEVER_BACKEND", "real")
    monkeypatch.setattr(s, "RETRIEVAL_MIN_SCORE", 0.40)
    monkeypatch.setattr(rag_ingest, "_get_embedder", lambda _name: _Normalized384Embedder())

    ap_prod = Product(
        sku="APW20-PAR",
        name="AquaPure W-20 Laboratory Water Purifier",
        category="Water Purification",
        status="active",
        description="Purifier",
        specs=[],
    )
    ns_prod = Product(
        sku="NSXR-PAR",
        name="NovaScan XR-200",
        category="Imaging",
        status="active",
        description="Scanner",
        specs=[],
    )
    db_session.add_all([ap_prod, ns_prod])
    db_session.flush()

    ap_doc = KnowledgeDocument(
        product_id=ap_prod.id,
        title="AquaPure W-20 Operator Manual",
        version="v1.0",
        file_path="manuals/ap/manual.pdf",
        status="indexed",
        is_active=True,
    )
    ns_doc = KnowledgeDocument(
        product_id=ns_prod.id,
        title="NovaScan XR-200 Manual",
        version="v3.2",
        file_path="manuals/ns/manual.pdf",
        status="indexed",
        is_active=True,
    )
    db_session.add_all([ap_doc, ns_doc])
    db_session.commit()

    ap_pdf = _make_pdf(
        tmp_path / "aquapure.pdf",
        [
            "2. Specifications\nOutput Flow Rate: 18.5 litres per hour.",
            (
                "3. Installation\nConnect feedwater tubing to INLET-A and DRAIN-B on benchtop.\n"
                "Replace purification cartridge BM-CART-940X every 180 days or 3,600 litres.\n"
                "Error W-103: Resistivity low; replace cartridge and flush 5 litres."
            ),
        ],
    )
    ns_pdf = _make_pdf(
        tmp_path / "novascan.pdf",
        [
            "1. NovaScan XR-200 Calibration\nRun XR-200 detector calibration before xray scanning.",
        ],
    )

    retriever.ingest_manual(
        ap_doc.id,
        str(ap_pdf),
        ap_doc.title,
        ap_prod.name,
        product_id=ap_prod.id,
        version="v1.0",
        active_status=True,
    )
    retriever.ingest_manual(
        ns_doc.id,
        str(ns_pdf),
        ns_doc.title,
        ns_prod.name,
        product_id=ns_prod.id,
        version="v3.2",
        active_status=True,
    )

    queries = [
        ("What is the output flow rate of AquaPure W-20?", ap_prod.id, 1, "v1.0"),
        ("List installation steps INLET-A DRAIN-B for AquaPure W-20", ap_prod.id, 2, "v1.0"),
        ("When should I replace cartridge BM-CART-940X?", ap_prod.id, 2, "v1.0"),
        ("What does error W-103 mean on AquaPure W-20?", ap_prod.id, 2, "v1.0"),
        ("How to calibrate NovaScan XR-200 detector?", ns_prod.id, 1, "v3.2"),
    ]

    for question, expected_pid, expected_page, expected_ver in queries:
        hits = rag_search.search(question, k=4, product_id=expected_pid)
        assert hits
        assert hits[0]["product_id"] == expected_pid
        assert hits[0]["page"] == expected_page
        assert hits[0]["document_version"] == expected_ver

    wifi_hits = rag_search.search("Does AquaPure support Wi-Fi Bluetooth?", k=4, product_id=ap_prod.id)
    assert not wifi_hits or wifi_hits[0]["score"] < 0.40


def test_startup_creates_upload_dir_and_flags_missing_files_or_vectors(
    db_session: Session,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    s = get_settings()
    upload_root = tmp_path / "mounted_uploads"
    assert not upload_root.exists()
    monkeypatch.setattr(s, "UPLOAD_DIR", str(upload_root))
    monkeypatch.setattr(s, "STORAGE_BACKEND", "local")

    knowledge_service.ensure_upload_dir()
    assert upload_root.is_dir()

    prod = Product(
        sku="STARTUP-1",
        name="Startup Device",
        category="Lab",
        status="active",
        description="Test",
        specs=[],
    )
    db_session.add(prod)
    db_session.flush()

    # 1. Valid manual with BOTH stored PDF file and pgvector chunk stays "indexed"
    valid_doc = KnowledgeDocument(
        product_id=prod.id,
        title="Valid Manual",
        version="v1.0",
        file_path="manuals/valid-doc/valid.pdf",
        status="indexed",
        is_active=True,
        chunk_count=1,
    )
    # 2. Missing file (with chunk) -> marked failed "Re-upload required"
    no_file_doc = KnowledgeDocument(
        product_id=prod.id,
        title="Missing File Manual",
        version="v1.0",
        file_path="manuals/no-file/missing.pdf",
        status="indexed",
        is_active=True,
        chunk_count=1,
    )
    # 3. File exists on disk, 0 vectors -> marked failed "Re-upload required"
    no_vec_doc = KnowledgeDocument(
        product_id=prod.id,
        title="Missing Vectors Manual",
        version="v1.0",
        file_path="manuals/no-vec/present.pdf",
        status="indexed",
        is_active=True,
        chunk_count=1,
    )
    db_session.add_all([valid_doc, no_file_doc, no_vec_doc])
    db_session.flush()

    for rel in (valid_doc.file_path, no_vec_doc.file_path):
        target = upload_root / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(b"%PDF-1.4\nhello")

    vec = [1.0 / math.sqrt(EMBEDDING_DIM)] * EMBEDDING_DIM
    db_session.add_all(
        [
            KnowledgeChunk(
                id=f"{valid_doc.id}:1:0",
                chunk_id=f"{valid_doc.id}:1:0",
                document_id=valid_doc.id,
                product_id=prod.id,
                product_name=prod.name,
                document_name=valid_doc.title,
                document_version="v1.0",
                document_type="Operator Manual",
                page_number=1,
                section_heading="General",
                chunk_index=0,
                active_status=True,
                content="Valid chunk text",
                embedding=vec,
            ),
            KnowledgeChunk(
                id=f"{no_file_doc.id}:1:0",
                chunk_id=f"{no_file_doc.id}:1:0",
                document_id=no_file_doc.id,
                product_id=prod.id,
                product_name=prod.name,
                document_name=no_file_doc.title,
                document_version="v1.0",
                document_type="Operator Manual",
                page_number=1,
                section_heading="General",
                chunk_index=0,
                active_status=True,
                content="Chunk without PDF file",
                embedding=vec,
            ),
        ]
    )
    db_session.commit()

    flagged = knowledge_service.verify_indexed_manuals_integrity(bind_engine=db_session.get_bind())
    assert flagged >= 2  # Includes seeded placeholder manuals too

    db_session.refresh(valid_doc)
    db_session.refresh(no_file_doc)
    db_session.refresh(no_vec_doc)

    assert valid_doc.status == "indexed"
    assert valid_doc.error is None
    assert no_file_doc.status == "failed"
    assert no_file_doc.error == "Re-upload required"
    assert no_vec_doc.status == "failed"
    assert no_vec_doc.error == "Re-upload required"


def test_startup_creates_model_cache_dirs(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    s = get_settings()
    hf_dir = tmp_path / "cache" / "huggingface"
    pdx_dir = tmp_path / "cache" / "paddlex"
    monkeypatch.setattr(s, "HF_HOME", str(hf_dir))
    monkeypatch.setattr(s, "PADDLE_PDX_CACHE_HOME", str(pdx_dir))
    monkeypatch.delenv("HF_HOME", raising=False)
    monkeypatch.delenv("PADDLE_PDX_CACHE_HOME", raising=False)

    knowledge_service.ensure_model_cache_dirs()

    assert hf_dir.is_dir()
    assert pdx_dir.is_dir()
    assert os.environ.get("HF_HOME") == str(hf_dir)
    assert os.environ.get("PADDLE_PDX_CACHE_HOME") == str(pdx_dir)

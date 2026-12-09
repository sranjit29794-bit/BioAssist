"""Unit and integration tests for the merged real RAG (Chroma + PyMuPDF) and OCR (PaddleOCR) modules."""

from __future__ import annotations

from pathlib import Path
import sys
from types import SimpleNamespace
from unittest.mock import MagicMock

import fitz
import pytest

from app.ai import ocr, retriever
from app.ai.ocr_engine import engine as ocr_engine, fields as ocr_fields
from app.ai.rag import ingest as rag_ingest, search as rag_search
from app.config import get_settings


@pytest.fixture(autouse=True)
def _reset_ai_state(monkeypatch: pytest.MonkeyPatch, tmp_path: Path):
    settings = get_settings()
    monkeypatch.setattr(settings, "RETRIEVER_BACKEND", "stub")
    monkeypatch.setattr(settings, "OCR_BACKEND", "stub")
    monkeypatch.setattr(settings, "CHROMA_DIR", str(tmp_path / "chroma_unit"))
    monkeypatch.setattr(settings, "CHUNK_SIZE", 800)
    monkeypatch.setattr(settings, "CHUNK_OVERLAP", 100)

    rag_ingest._embedder = None
    rag_ingest._embedder_model_name = None
    rag_ingest._chroma_client = None
    rag_ingest._chroma_dir_resolved = None
    ocr_engine._engine = None
    ocr_engine._engine_major_version = None
    yield
    rag_ingest._embedder = None
    rag_ingest._embedder_model_name = None
    rag_ingest._chroma_client = None
    rag_ingest._chroma_dir_resolved = None
    ocr_engine._engine = None
    ocr_engine._engine_major_version = None


def _make_sample_pdf(path: Path, pages_text: list[str]) -> Path:
    doc = fitz.open()
    for text in pages_text:
        page = doc.new_page()
        page.insert_text((72, 72), text)
    doc.save(str(path))
    doc.close()
    return path


class _DeterministicEmbedder:
    """Lightweight keyword-projection embedder for fast offline ChromaDB unit tests."""

    _TOPICS = ("calibration", "ba-480", "reagent", "throughput", "novascan", "xr-200", "warranty", "mars")

    def encode(self, texts, **_kwargs):
        vectors = []
        for txt in texts:
            lowered = txt.lower()
            vec = [1.0 if term in lowered else 0.01 for term in self._TOPICS]
            norm = sum(v * v for v in vec) ** 0.5
            vectors.append([v / norm for v in vec])
        return vectors


def test_real_rag_ingest_retrieve_and_delete_with_generated_pdf(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
):
    pdf_path = _make_sample_pdf(
        tmp_path / "ba480_mini.pdf",
        [
            "Page 1: The BA-480 Clinical Chemistry Analyzer runs 480 photometric tests per hour.",
            "Page 2: Calibrate the BA-480 every 14 days and after every reagent lot change.",
        ],
    )

    settings = get_settings()
    monkeypatch.setattr(settings, "RETRIEVER_BACKEND", "real")
    monkeypatch.setattr(rag_ingest, "_get_embedder", lambda _name: _DeterministicEmbedder())

    count = retriever.ingest_manual("doc-unit-1", str(pdf_path), "BA-480 Mini Manual", "BA-480")
    assert count == 2

    collection = rag_ingest.get_collection(create=False)
    stored = collection.get(where={"doc_id": "doc-unit-1"}, include=["metadatas", "documents"])
    assert len(stored["ids"]) == 2
    for meta in stored["metadatas"]:
        assert {"doc_id", "document", "page", "product", "chunk_id"} <= set(meta.keys())
        assert meta["document"] == "BA-480 Mini Manual"
        assert meta["product"] == "BA-480"

    hits = retriever.retrieve("How often calibrate BA-480 reagent?", k=2)
    assert len(hits) == 2
    assert hits[0]["document"] == "BA-480 Mini Manual"
    assert hits[0]["page"] == 2
    assert 0.0 <= hits[0]["score"] <= 1.0
    assert hits[0]["score"] >= hits[1]["score"]

    # Delete removes chunks cleanly
    retriever.delete_manual("doc-unit-1")
    assert collection.count() == 0
    assert retriever.retrieve("BA-480 calibration", k=2) == []


def test_real_retrieve_runtime_error_falls_back_to_empty(monkeypatch: pytest.MonkeyPatch):
    settings = get_settings()
    monkeypatch.setattr(settings, "RETRIEVER_BACKEND", "real")

    def _boom(*_args, **_kwargs):
        raise RuntimeError("chroma index corrupted")

    monkeypatch.setattr(rag_search, "search", _boom)
    assert retriever.retrieve("BA-480 calibration") == []


def test_chroma_distance_to_cosine_similarity_clamping(monkeypatch: pytest.MonkeyPatch):
    mock_collection = MagicMock()
    mock_collection.count.return_value = 3
    mock_collection.query.return_value = {
        "documents": [["Chunk A", "Chunk B", "Chunk C"]],
        "metadatas": [
            [
                {"document": "Doc A", "page": 2},
                {"title": "Doc B", "page": "5"},
                {"document": "Doc C", "page": 1},
            ]
        ],
        "distances": [[0.35, -0.05, 1.4]],
    }
    mock_embedder = MagicMock()
    mock_embedder.encode.return_value = [[0.1, 0.2]]
    monkeypatch.setattr(rag_ingest, "get_collection", lambda create=False: mock_collection)
    monkeypatch.setattr(rag_ingest, "get_embedder", lambda model_name=None: mock_embedder)

    results = rag_search.search("test query", k=3)
    assert [r["score"] for r in results] == [1.0, pytest.approx(0.65), 0.0]
    assert results[0]["document"] == "Doc B"
    assert results[1]["document"] == "Doc A"


def test_real_ocr_does_not_bypass_on_filename_and_handles_corrupt_file(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
):
    settings = get_settings()
    monkeypatch.setattr(settings, "OCR_BACKEND", "real")

    # 1. Filename with "complete" must NOT bypass real OCR
    pdf_path = _make_sample_pdf(tmp_path / "something_complete.pdf", ["Unrelated scanned notes without fields."])
    res_no_fields = ocr.validate_document(str(pdf_path), "GST Certificate")
    assert res_no_fields["status"] == "incomplete"
    assert set(res_no_fields["missing_fields"]) == set(ocr.MANDATORY_FIELDS["GST Certificate"])

    # 2. Valid PDF with real embedded compliance text works end-to-end without PaddleOCR download
    gst_pdf = _make_sample_pdf(
        tmp_path / "real_gst.pdf",
        [
            "Company Name: Medisys West Diagnostics Pvt Ltd\n"
            "GSTIN: 27AABCM1234F1Z5\n"
            "Registration Date: 12/04/2024\n"
            "Address: Plot 14, Hinjawadi Phase 2, Pune 411057\n"
        ],
    )
    res_ok = ocr.validate_document(str(gst_pdf), "GST Certificate")
    assert res_ok["status"] == "complete"
    assert res_ok["missing_fields"] == []
    assert res_ok["extracted"]["gstin"] == "27AABCM1234F1Z5"
    assert res_ok["extracted"]["registration_date"] == "2024-04-12"

    # 3. Corrupt PDF returns safe structured error dict instead of raising an exception
    corrupt_pdf = tmp_path / "corrupt.pdf"
    corrupt_pdf.write_bytes(b"%PDF-1.4\ncorrupted-garbage-bytes")
    res_corrupt = ocr.validate_document(str(corrupt_pdf), "GST Certificate")
    assert res_corrupt["status"] == "incomplete"
    assert "error" in res_corrupt
    assert set(res_corrupt["missing_fields"]) == set(ocr.MANDATORY_FIELDS["GST Certificate"])


def test_doc_fields_extraction_and_ocr_typo_fixes():
    text = (
        "DISTRIBUTOR KYC FORM\n"
        "Company Name: NovaMed Supplies Pvt Ltd\n"
        "PAN Number: AABCM I234 F\n"
        "Authorized Signatory:\n"
        "Ananya Rao\n"
        "Address: 22 MG Road, Bengaluru\n"
    )
    raw = ocr_fields.extract_fields(text, ocr.MANDATORY_FIELDS["KYC Form"])
    validated, warnings = ocr_fields.validate_fields(raw)
    assert warnings == []
    assert validated["pan_number"] == "AABCM1234F"
    assert validated["company_name"] == "NovaMed Supplies Pvt Ltd"
    assert validated["authorized_signatory"] == "Ananya Rao"

    incomplete_text = (
        "Company Name: NovaMed Supplies Pvt Ltd\n"
        "PAN Number: AABCM1234F\n"
        "(Authorized Signatory and Registered Address missing)\n"
    )
    raw_inc = ocr_fields.extract_fields(incomplete_text, ocr.MANDATORY_FIELDS["KYC Form"])
    val_inc, _ = ocr_fields.validate_fields(raw_inc)
    assert val_inc["authorized_signatory"] is None
    assert val_inc["address"] is None


def test_ocr_engine_singleton_init_once(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    mock_instance = MagicMock()
    mock_instance.predict.return_value = [{"rec_texts": ["GSTIN: 27AABCM1234F1Z5"], "rec_scores": [0.95]}]
    mock_cls = MagicMock(return_value=mock_instance)
    monkeypatch.setitem(sys.modules, "paddleocr", SimpleNamespace(PaddleOCR=mock_cls))
    monkeypatch.setattr(ocr_engine.importlib.metadata, "version", lambda _name: "3.8.0")
    fake_img = SimpleNamespace(shape=(400, 300, 3))
    monkeypatch.setitem(sys.modules, "cv2", SimpleNamespace(imread=lambda _p: fake_img, INTER_AREA=3))

    img = tmp_path / "scan.png"
    img.write_bytes(b"\x89PNG\r\n\x1a\n")
    r1 = ocr_engine.ocr_file(str(img))
    r2 = ocr_engine.ocr_file(str(img))
    assert "27AABCM1234F1Z5" in r1.full_text
    assert r2.full_text == r1.full_text
    assert mock_cls.call_count == 1

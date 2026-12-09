"""Manual PDF ingestion pipeline: extract, chunk, embed, and store in ChromaDB."""

from __future__ import annotations

from collections.abc import Callable
import importlib
import logging
import os
from pathlib import Path
import re
import tempfile
import threading
import time
from typing import Any

from app.config import BACKEND_DIR, get_settings

logger = logging.getLogger("bioassist.ingest")

_MIN_PAGE_CHARS = 25
_MIN_CHUNK_CHARS = 20
_EMBED_BATCH_SIZE = 32
_CHROMA_BATCH_SIZE = 64
_COLLECTION_NAME = "manuals"

_SENTENCE_BREAK_RE = re.compile(r"[.!?](?:\s|$)")
_NUMBERED_HEADING_RE = re.compile(r"^(?:\d+(?:\.\d+)*)\.\s+([A-Z][^\n]{2,80})$")
_MD_HEADING_RE = re.compile(r"^#{1,4}\s+(.{2,80})$")

_embedder_lock = threading.Lock()
_embedder: Any = None
_embedder_model_name: str | None = None

_chroma_lock = threading.Lock()
_chroma_client: Any = None
_chroma_dir_resolved: str | None = None


def _detect_heading(line: str) -> str | None:
    stripped = (line or "").strip()
    if not stripped or len(stripped) > 90:
        return None
    m_md = _MD_HEADING_RE.match(stripped)
    if m_md:
        return m_md.group(1).strip()
    m_num = _NUMBERED_HEADING_RE.match(stripped)
    if m_num:
        return stripped
    return None


class IngestError(Exception):
    """Raised when manual extraction, embedding, or ChromaDB storage fails."""


def _import_required(module_name: str, package_label: str) -> Any:
    try:
        return importlib.import_module(module_name)
    except ImportError as exc:
        raise IngestError(
            f"Missing required package '{package_label}' (module '{module_name}')"
        ) from exc


def _resolve_chroma_dir(chroma_dir: str) -> Path:
    root = Path(chroma_dir)
    resolved = (root if root.is_absolute() else BACKEND_DIR / root).resolve()
    resolved.mkdir(parents=True, exist_ok=True)
    return resolved


def _get_embedder(model_name: str) -> Any:
    global _embedder, _embedder_model_name
    if _embedder is not None and _embedder_model_name == model_name:
        return _embedder

    with _embedder_lock:
        if _embedder is not None and _embedder_model_name == model_name:
            return _embedder

        st_mod = _import_required("sentence_transformers", "sentence-transformers")
        try:
            model_cls = getattr(st_mod, "SentenceTransformer")
            instance = model_cls(model_name)
        except Exception as exc:
            raise IngestError(f"Failed to load embedding model '{model_name}': {type(exc).__name__}") from exc

        _embedder = instance
        _embedder_model_name = model_name
        return _embedder


def _get_chroma_client(chroma_dir: str) -> Any:
    global _chroma_client, _chroma_dir_resolved
    resolved_path = _resolve_chroma_dir(chroma_dir)
    resolved_str = str(resolved_path)

    if _chroma_client is not None and _chroma_dir_resolved == resolved_str:
        return _chroma_client

    with _chroma_lock:
        if _chroma_client is not None and _chroma_dir_resolved == resolved_str:
            return _chroma_client

        chromadb = _import_required("chromadb", "chromadb")
        chromadb_config = _import_required("chromadb.config", "chromadb")
        try:
            client = chromadb.PersistentClient(
                path=resolved_str,
                settings=chromadb_config.Settings(anonymized_telemetry=False),
            )
        except Exception as exc:
            raise IngestError(f"Failed to initialize ChromaDB client: {type(exc).__name__}") from exc

        _chroma_client = client
        _chroma_dir_resolved = resolved_str
        return _chroma_client


def get_embedder(model_name: str | None = None) -> Any:
    """Return the lazily initialized SentenceTransformer singleton."""
    resolved_model = model_name or get_settings().EMBEDDING_MODEL
    return _get_embedder(resolved_model)


def preload_embedder() -> None:
    """Preload the SentenceTransformer singleton safely; errors are logged as type only."""
    try:
        settings = get_settings()
        if settings.RETRIEVER_BACKEND.strip().lower() == "real":
            get_embedder(settings.EMBEDDING_MODEL)
    except Exception as exc:
        logger.warning("Background embedder preload failed: %s", type(exc).__name__)


def get_collection(create: bool = False) -> Any | None:
    """Return the Chroma 'manuals' collection, or None if missing when create=False."""
    client = _get_chroma_client(get_settings().CHROMA_DIR)
    if create:
        return client.get_or_create_collection(
            name=_COLLECTION_NAME,
            metadata={"hnsw:space": "cosine"},
        )
    try:
        return client.get_collection(name=_COLLECTION_NAME)
    except Exception:
        return None


def _ocr_scanned_page(page: Any, fitz_mod: Any) -> str:
    """Render a low-text PDF page to a temp PNG and extract text via ocr_engine."""
    try:
        from app.ai.ocr_engine import engine as ocr_engine
    except Exception:
        return ""

    fd, temp_path = tempfile.mkstemp(suffix=".png")
    os.close(fd)
    try:
        matrix = fitz_mod.Matrix(200.0 / 72.0, 200.0 / 72.0)
        pix = page.get_pixmap(matrix=matrix, alpha=False)
        pix.save(temp_path)
        result = ocr_engine.ocr_file(temp_path, prefer_text_layer=False)
        return (result.full_text or "").strip()
    except Exception:
        return ""
    finally:
        Path(temp_path).unlink(missing_ok=True)


def extract_pages_with_total(file_path: str) -> tuple[list[tuple[int, str]], int]:
    """Extract (1-based page_number, text) pairs and total PDF page count using PyMuPDF."""
    start = time.monotonic()
    settings = get_settings()
    fitz = _import_required("fitz", "pymupdf")

    try:
        doc = fitz.open(str(file_path))
    except Exception as exc:
        raise IngestError(f"Failed to open PDF: {type(exc).__name__}") from exc

    pages: list[tuple[int, str]] = []
    total_pages = 0
    try:
        if getattr(doc, "is_encrypted", False):
            raise IngestError("Encrypted PDFs are not supported")

        total_pages = len(doc)
        limit = min(total_pages, max(0, int(settings.INGEST_MAX_PAGES)))
        for idx in range(limit):
            page = doc[idx]
            text = (page.get_text("text") or "").strip()
            if len(text) >= _MIN_PAGE_CHARS:
                pages.append((idx + 1, text))
            else:
                # Automatically run OCR fallback on low-text/scanned pages when enabled or when text layer is empty.
                ocr_text = _ocr_scanned_page(page, fitz)
                if len(ocr_text) >= _MIN_PAGE_CHARS:
                    pages.append((idx + 1, ocr_text))
                elif len(text) > 0:
                    pages.append((idx + 1, text))
    finally:
        doc.close()

    if not pages:
        raise IngestError("Document has no readable or OCR-extractable text.")

    elapsed = time.monotonic() - start
    logger.info("Extracted %d non-empty page(s) in %.3fs", len(pages), elapsed)
    return pages, total_pages


def extract_pages(file_path: str) -> list[tuple[int, str]]:
    """Extract (1-based page_number, text) pairs from a PDF using PyMuPDF."""
    pages, _ = extract_pages_with_total(file_path)
    return pages


def _find_split_point(text: str, start: int, end: int) -> int:
    """Choose a clean boundary inside text[start:end], preferring paragraph then sentence."""
    min_pos = start + max(1, (end - start) // 3)
    window = text[min_pos:end]

    para_idx = window.rfind("\n\n")
    if para_idx != -1:
        return min_pos + para_idx + 2

    last_sentence_end = -1
    for match in _SENTENCE_BREAK_RE.finditer(window):
        last_sentence_end = min_pos + match.end()
    if last_sentence_end > start:
        return last_sentence_end

    newline_idx = window.rfind("\n")
    if newline_idx != -1:
        return min_pos + newline_idx + 1

    space_idx = window.rfind(" ")
    if space_idx != -1:
        return min_pos + space_idx + 1

    return end


def _resolve_section_heading(text: str, pos: int, carry_heading: str) -> str:
    """Return the active section heading up to character offset `pos`."""
    prefix = text[: pos + 80]
    active = carry_heading
    for line in prefix.splitlines():
        found = _detect_heading(line)
        if found:
            active = found
    return active


def chunk_pages(
    pages: list[tuple[int, str]],
    size: int,
    overlap: int,
) -> list[dict]:
    """Split each page into overlapping chunks preserving page numbers and section headings."""
    chunk_size = max(1, int(size))
    chunk_overlap = max(0, min(int(overlap), chunk_size - 1)) if chunk_size > 1 else 0

    chunks: list[dict] = []
    carry_heading = "General"
    global_idx = 0

    for page_num, raw_text in pages:
        text = (raw_text or "").strip()
        if len(text) < _MIN_CHUNK_CHARS:
            continue

        start = 0
        text_len = len(text)

        while start < text_len:
            end = min(text_len, start + chunk_size)
            if end < text_len:
                split_at = _find_split_point(text, start, end)
                if split_at > start:
                    end = split_at

            piece = text[start:end].strip()
            section_heading = _resolve_section_heading(text, start, carry_heading)
            if len(piece) >= _MIN_CHUNK_CHARS:
                chunks.append(
                    {
                        "page": int(page_num),
                        "index": global_idx,
                        "section_heading": section_heading,
                        "text": piece,
                    }
                )
                global_idx += 1

            # Update carry_heading from lines within this slice for next chunk / next page
            carry_heading = _resolve_section_heading(text, end - 1, carry_heading)

            if end >= text_len:
                break

            next_start = end - chunk_overlap
            if next_start <= start:
                next_start = end
            while next_start < text_len and text[next_start].isspace():
                next_start += 1
            start = next_start

    return chunks


def _encode_texts(embedder: Any, texts: list[str]) -> list[list[float]]:
    vectors: list[list[float]] = []
    for offset in range(0, len(texts), _EMBED_BATCH_SIZE):
        batch = texts[offset : offset + _EMBED_BATCH_SIZE]
        encoded = embedder.encode(
            batch,
            batch_size=_EMBED_BATCH_SIZE,
            normalize_embeddings=True,
            show_progress_bar=False,
        )
        if hasattr(encoded, "tolist"):
            encoded = encoded.tolist()
        for row in encoded:
            vectors.append([float(x) for x in row])
    return vectors


def _delete_doc_chunks(collection: Any, doc_id: str) -> None:
    collection.delete(where={"doc_id": doc_id})


def delete_manual_from_chroma(doc_id: str) -> None:
    """Remove all chunks for `doc_id` from ChromaDB; succeed cleanly if doc or collection is absent."""
    settings = get_settings()
    client = _get_chroma_client(settings.CHROMA_DIR)

    try:
        collection = client.get_collection(name=_COLLECTION_NAME)
    except Exception:
        return None

    try:
        _delete_doc_chunks(collection, doc_id)
    except Exception:
        return None
    return None


def set_document_active_in_chroma(doc_id: str, active: bool) -> int:
    """Update active_status metadata for all existing chunks of `doc_id`; return updated count."""
    collection = get_collection(create=False)
    if collection is None:
        return 0
    try:
        res = collection.get(where={"doc_id": doc_id}, include=["metadatas"])
    except Exception:
        return 0
    ids = res.get("ids") or []
    metas = res.get("metadatas") or []
    if not ids:
        return 0
    updated_metas = []
    for meta in metas:
        next_meta = dict(meta or {})
        next_meta["active_status"] = bool(active)
        updated_metas.append(next_meta)
    collection.update(ids=ids, metadatas=updated_metas)
    return len(ids)


def ingest_manual_detailed(
    doc_id: str,
    file_path: str,
    title: str,
    product: str,
    *,
    product_id: str | None = None,
    version: str = "v1.0",
    document_type: str = "Operator Manual",
    active_status: bool = True,
    status_callback: Callable[[str], None] | None = None,
) -> dict[str, int]:
    """Extract, chunk, embed, and idempotently store manual chunks in ChromaDB."""
    start = time.monotonic()
    settings = get_settings()

    def _notify(stage: str) -> None:
        if status_callback is not None:
            status_callback(stage)

    _notify("extracting")
    pages, total_pages = extract_pages_with_total(file_path)

    _notify("chunking")
    chunks = chunk_pages(pages, size=settings.CHUNK_SIZE, overlap=settings.CHUNK_OVERLAP)
    if not chunks:
        raise IngestError("no extractable text")

    _notify("embedding")
    embedder = _get_embedder(settings.EMBEDDING_MODEL)
    enriched_texts = [
        f"{product} | {title} ({version}) | {c.get('section_heading', 'General')}\n{c['text']}"
        for c in chunks
    ]
    embeddings = _encode_texts(embedder, enriched_texts)
    if len(embeddings) != len(chunks):
        raise IngestError("Embedding count mismatch")

    _notify("indexing")
    client = _get_chroma_client(settings.CHROMA_DIR)
    try:
        collection = client.get_or_create_collection(
            name=_COLLECTION_NAME,
            metadata={"hnsw:space": "cosine"},
        )
    except Exception as exc:
        raise IngestError(f"Failed to open Chroma collection: {type(exc).__name__}") from exc

    # Remove any prior chunks for this doc_id so re-ingestion stays idempotent.
    try:
        _delete_doc_chunks(collection, doc_id)
    except Exception:
        pass

    resolved_product_id = str(product_id or "")
    try:
        for offset in range(0, len(chunks), _CHROMA_BATCH_SIZE):
            batch_chunks = chunks[offset : offset + _CHROMA_BATCH_SIZE]
            batch_embs = embeddings[offset : offset + _CHROMA_BATCH_SIZE]
            chunk_ids = [f"{doc_id}:{c['page']}:{c['index']}" for c in batch_chunks]
            collection.add(
                ids=chunk_ids,
                documents=[c["text"] for c in batch_chunks],
                embeddings=batch_embs,
                metadatas=[
                    {
                        "chunk_id": f"{doc_id}:{c['page']}:{c['index']}",
                        "product_id": resolved_product_id,
                        "product_name": str(product),
                        "document_id": doc_id,
                        "document_name": str(title),
                        "document_version": str(version),
                        "document_type": str(document_type),
                        "page_number": int(c["page"]),
                        "section_heading": str(c.get("section_heading") or "General"),
                        "chunk_index": int(c["index"]),
                        "active_status": bool(active_status),
                        # Compatibility aliases kept for existing tools/tests
                        "doc_id": doc_id,
                        "document": str(title),
                        "page": int(c["page"]),
                        "product": str(product),
                    }
                    for c in batch_chunks
                ],
            )
    except Exception as exc:
        try:
            _delete_doc_chunks(collection, doc_id)
        except Exception:
            pass
        raise IngestError(f"Failed to store manual chunks in ChromaDB: {type(exc).__name__}") from exc

    elapsed = time.monotonic() - start
    logger.info(
        "Ingested manual doc_id=%s pages=%d chunks=%d elapsed_s=%.3f",
        doc_id,
        total_pages,
        len(chunks),
        elapsed,
    )
    return {"chunk_count": len(chunks), "page_count": total_pages}


def ingest_manual_to_chroma(
    doc_id: str,
    file_path: str,
    title: str,
    product: str,
    *,
    product_id: str | None = None,
    version: str = "v1.0",
    document_type: str = "Operator Manual",
    active_status: bool = True,
    status_callback: Callable[[str], None] | None = None,
) -> int:
    """Extract, chunk, embed, and store a product manual in ChromaDB; return chunk count."""
    result = ingest_manual_detailed(
        doc_id,
        file_path,
        title,
        product,
        product_id=product_id,
        version=version,
        document_type=document_type,
        active_status=active_status,
        status_callback=status_callback,
    )
    return result["chunk_count"]

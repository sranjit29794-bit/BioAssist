"""Real ChromaDB + SentenceTransformer RAG helpers."""
from app.ai.rag.ingest import (
    IngestError,
    chunk_pages,
    delete_manual_from_chroma,
    extract_pages,
    extract_pages_with_total,
    get_collection,
    get_embedder,
    ingest_manual_detailed,
    ingest_manual_to_chroma,
    preload_embedder,
    set_document_active_in_chroma,
)

__all__ = [
    "IngestError",
    "chunk_pages",
    "delete_manual_from_chroma",
    "extract_pages",
    "extract_pages_with_total",
    "get_collection",
    "get_embedder",
    "ingest_manual_detailed",
    "ingest_manual_to_chroma",
    "preload_embedder",
    "set_document_active_in_chroma",
]

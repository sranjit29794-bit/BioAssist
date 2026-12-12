"""Real SentenceTransformer + Supabase PostgreSQL pgvector RAG helpers."""
from app.ai.rag.ingest import (
    IngestError,
    chunk_pages,
    count_chunks_in_pgvector,
    delete_manual_from_pgvector,
    extract_pages,
    extract_pages_with_total,
    get_embedder,
    ingest_manual_detailed,
    ingest_manual_to_pgvector,
    preload_embedder,
    set_document_active,
    set_document_active_in_pgvector,
)

__all__ = [
    "IngestError",
    "chunk_pages",
    "count_chunks_in_pgvector",
    "delete_manual_from_pgvector",
    "extract_pages",
    "extract_pages_with_total",
    "get_embedder",
    "ingest_manual_detailed",
    "ingest_manual_to_pgvector",
    "preload_embedder",
    "set_document_active",
    "set_document_active_in_pgvector",
]

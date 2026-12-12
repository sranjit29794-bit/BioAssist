"""Safe, idempotent migration script from local ChromaDB ('manuals') to PostgreSQL pgvector.

Reads existing chunks, metadata, and 384-d embeddings from ChromaDB without deleting
ChromaDB files or modifying existing application documents, validates referential
integrity against `knowledge_documents` and `products`, prevents duplicate chunks,
supports safe retries, and reports any orphaned/failed records.

Usage:
    python scripts/migrate_chroma_to_pgvector.py --chroma-dir chroma_data
    python scripts/migrate_chroma_to_pgvector.py --chroma-dir chroma_data --strict
"""
from __future__ import annotations

import argparse
from collections import defaultdict
import importlib
from pathlib import Path
import sys
from typing import Any

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from sqlalchemy import select  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from app.ai.rag import ingest as rag_ingest  # noqa: E402
from app.database import SessionLocal, use_rag_db  # noqa: E402
from app.models.knowledge import KnowledgeDocument  # noqa: E402
from app.models.knowledge_chunk import EMBEDDING_DIM, KnowledgeChunk  # noqa: E402
from app.models.product import Product  # noqa: E402


def _open_legacy_collection(chroma_dir: str) -> Any | None:
    try:
        chromadb = importlib.import_module("chromadb")
        chromadb_config = importlib.import_module("chromadb.config")
    except ImportError as exc:
        raise RuntimeError(
            "chromadb package is not installed; legacy ChromaDB migration requires chromadb."
        ) from exc

    resolved = (Path(chroma_dir) if Path(chroma_dir).is_absolute() else BACKEND_ROOT / chroma_dir).resolve()
    if not resolved.exists():
        return None
    client = chromadb.PersistentClient(
        path=str(resolved),
        settings=chromadb_config.Settings(anonymized_telemetry=False),
    )
    try:
        return client.get_collection(name="manuals")
    except Exception:
        return None


def migrate_chroma_collection_to_pgvector(
    db: Session,
    *,
    collection: Any | None = None,
    chroma_dir: str = "chroma_data",
) -> dict[str, Any]:
    """Copy valid ChromaDB chunks into `knowledge_chunks` idempotently and return summary stats."""
    col = collection if collection is not None else _open_legacy_collection(chroma_dir)
    if col is None:
        return {
            "total_chroma_chunks": 0,
            "documents_migrated": 0,
            "chunks_migrated": 0,
            "documents_skipped_unchanged": 0,
            "failed_records": [],
        }

    total_count = int(col.count())
    if total_count <= 0:
        return {
            "total_chroma_chunks": 0,
            "documents_migrated": 0,
            "chunks_migrated": 0,
            "documents_skipped_unchanged": 0,
            "failed_records": [],
        }

    payload = col.get(include=["documents", "metadatas", "embeddings"])
    ids = payload.get("ids") or []
    docs_text = payload.get("documents") or []
    metas = payload.get("metadatas") or []
    embeddings = payload.get("embeddings")
    if embeddings is None:
        embeddings = []

    grouped: dict[str, list[dict[str, Any]]] = defaultdict(list)
    failed_records: list[dict[str, Any]] = []

    for idx, raw_id in enumerate(ids):
        meta = metas[idx] if idx < len(metas) and isinstance(metas[idx], dict) else {}
        text_val = docs_text[idx] if idx < len(docs_text) else ""
        emb_raw = embeddings[idx] if idx < len(embeddings) else None
        doc_id = str(meta.get("document_id") or meta.get("doc_id") or "").strip()
        if not doc_id:
            failed_records.append(
                {
                    "chunk_id": str(raw_id),
                    "document_id": None,
                    "title": meta.get("document_name") or meta.get("document"),
                    "product_id": meta.get("product_id"),
                    "chunk_count": 1,
                    "reason": "Missing document_id in Chroma metadata",
                }
            )
            continue

        emb_list = [float(x) for x in emb_raw] if emb_raw is not None else []
        grouped[doc_id].append(
            {
                "raw_id": str(raw_id),
                "meta": meta,
                "text": str(text_val or ""),
                "embedding": emb_list,
            }
        )

    documents_migrated = 0
    chunks_migrated = 0
    documents_skipped_unchanged = 0

    for doc_id, entries in grouped.items():
        first_meta = entries[0]["meta"]
        title_hint = str(first_meta.get("document_name") or first_meta.get("document") or first_meta.get("title") or "")
        product_id_hint = str(first_meta.get("product_id") or "").strip()

        doc_row = db.get(KnowledgeDocument, doc_id)
        if not doc_row:
            failed_records.append(
                {
                    "document_id": doc_id,
                    "title": title_hint,
                    "product_id": product_id_hint or None,
                    "chunk_count": len(entries),
                    "reason": "Missing parent row in knowledge_documents (orphaned ChromaDB entry)",
                }
            )
            continue

        product_row = db.get(Product, doc_row.product_id)
        if not product_row:
            failed_records.append(
                {
                    "document_id": doc_id,
                    "title": doc_row.title,
                    "product_id": doc_row.product_id,
                    "chunk_count": len(entries),
                    "reason": "Missing parent row in products",
                }
            )
            continue

        # Deduplicate within the document by (page_number, chunk_index) and validate dimensions.
        seen_keys: set[tuple[int, int]] = set()
        chunks_to_store: list[dict[str, Any]] = []
        vectors_to_store: list[list[float]] = []
        invalid_dim = False

        for fallback_idx, entry in enumerate(entries):
            meta = entry["meta"]
            text_val = entry["text"].strip()
            vec = entry["embedding"]
            if len(vec) != EMBEDDING_DIM:
                invalid_dim = True
                break
            if not text_val:
                continue
            page_num = int(meta.get("page_number") if meta.get("page_number") is not None else (meta.get("page") or 1))
            chunk_idx = int(meta.get("chunk_index") if meta.get("chunk_index") is not None else fallback_idx)
            key = (page_num, chunk_idx)
            if key in seen_keys:
                continue
            seen_keys.add(key)
            chunks_to_store.append(
                {
                    "page": page_num,
                    "index": chunk_idx,
                    "section_heading": str(meta.get("section_heading") or "General"),
                    "text": text_val,
                }
            )
            vectors_to_store.append(vec)

        if invalid_dim or not chunks_to_store:
            failed_records.append(
                {
                    "document_id": doc_id,
                    "title": doc_row.title,
                    "product_id": product_row.id,
                    "chunk_count": len(entries),
                    "reason": f"Invalid embedding dimensions (expected {EMBEDDING_DIM}) or empty chunks",
                }
            )
            continue

        existing_count = len(
            db.scalars(select(KnowledgeChunk.id).where(KnowledgeChunk.document_id == doc_id)).all()
        )
        try:
            with use_rag_db(db):
                stored = rag_ingest.upsert_chunks_to_pgvector(
                    doc_id=doc_row.id,
                    product_id=product_row.id,
                    product_name=product_row.name,
                    title=doc_row.title,
                    version=doc_row.version,
                    document_type=doc_row.document_type or "Operator Manual",
                    active_status=bool(doc_row.is_active),
                    chunks=chunks_to_store,
                    embeddings=vectors_to_store,
                )
            if existing_count == stored:
                documents_skipped_unchanged += 1
            else:
                documents_migrated += 1
            chunks_migrated += stored
        except Exception as exc:
            db.rollback()
            failed_records.append(
                {
                    "document_id": doc_id,
                    "title": doc_row.title,
                    "product_id": product_row.id,
                    "chunk_count": len(chunks_to_store),
                    "reason": f"{type(exc).__name__}: {exc}",
                }
            )

    return {
        "total_chroma_chunks": total_count,
        "documents_migrated": documents_migrated,
        "chunks_migrated": chunks_migrated,
        "documents_skipped_unchanged": documents_skipped_unchanged,
        "failed_records": failed_records,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Migrate legacy ChromaDB manual chunks into PostgreSQL pgvector.")
    parser.add_argument(
        "--chroma-dir",
        default="chroma_data",
        help="Path to legacy ChromaDB persistence directory (default: chroma_data).",
    )
    parser.add_argument(
        "--strict",
        action="store_true",
        help="Exit non-zero if any orphaned or failed Chroma records are reported.",
    )
    args = parser.parse_args()

    with SessionLocal() as db:
        summary = migrate_chroma_collection_to_pgvector(db, chroma_dir=args.chroma_dir)

    print(
        f"Chroma dir: {args.chroma_dir} | Total Chroma chunks read: {summary['total_chroma_chunks']}"
    )
    print(
        f"PostgreSQL pgvector: documents_migrated={summary['documents_migrated']}, "
        f"documents_retried_idempotently={summary['documents_skipped_unchanged']}, "
        f"chunks_stored={summary['chunks_migrated']}, "
        f"failed_or_orphaned={len(summary['failed_records'])}"
    )
    for rec in summary["failed_records"]:
        print(
            f"[FAILED/ORPHANED] doc_id={rec.get('document_id')} title={rec.get('title')!r} "
            f"product_id={rec.get('product_id')} chunks={rec.get('chunk_count')} reason={rec.get('reason')}"
        )

    if args.strict and summary["failed_records"]:
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())

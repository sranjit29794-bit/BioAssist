"""Idempotent script to re-ingest all 'indexed' knowledge_documents into PostgreSQL pgvector.

Usage:
    python scripts/reindex.py
"""
from pathlib import Path
import sys

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from sqlalchemy import select  # noqa: E402

from app.ai import retriever  # noqa: E402
from app.config import BACKEND_DIR, get_settings  # noqa: E402
from app.database import SessionLocal, use_rag_db  # noqa: E402
from app.models.knowledge import KnowledgeDocument  # noqa: E402
from app.models.product import Product  # noqa: E402


def _resolve_manual_path(file_path: str) -> Path:
    settings = get_settings()
    upload_root = Path(settings.UPLOAD_DIR)
    base_dir = (upload_root if upload_root.is_absolute() else BACKEND_DIR / upload_root).resolve()
    return (base_dir / file_path).resolve()


def main() -> int:
    settings = get_settings()
    previous_backend = settings.RETRIEVER_BACKEND
    settings.RETRIEVER_BACKEND = "real"

    indexed_count = 0
    skipped_missing = 0
    failed_count = 0

    try:
        with SessionLocal() as db:
            rows = db.execute(
                select(KnowledgeDocument, Product)
                .outerjoin(Product, KnowledgeDocument.product_id == Product.id)
                .where(KnowledgeDocument.status == "indexed")
                .order_by(KnowledgeDocument.uploaded_at.asc())
            ).all()

            for doc, product in rows:
                resolved = _resolve_manual_path(doc.file_path)
                if not resolved.is_file():
                    skipped_missing += 1
                    print(f"[SKIP] Missing PDF on disk for doc_id={doc.id} ({doc.title})")
                    continue

                product_name = product.name if product else "Unknown"
                try:
                    from app.ai.rag import ingest as rag_ingest
                    from app.models.user import utc_now

                    with use_rag_db(db):
                        retriever.delete_manual(doc.id)
                        result = rag_ingest.ingest_manual_detailed(
                            doc.id,
                            str(resolved),
                            doc.title,
                            product_name,
                            product_id=doc.product_id,
                            version=doc.version,
                            document_type=doc.document_type or "Operator Manual",
                            active_status=bool(doc.is_active),
                        )
                    doc.chunk_count = result["chunk_count"]
                    doc.page_count = result["page_count"]
                    doc.indexed_at = utc_now()
                    db.add(doc)
                    db.commit()
                    indexed_count += 1
                    print(
                        f"[OK] Re-indexed doc_id={doc.id} title={doc.title!r} "
                        f"chunks={doc.chunk_count} pages={doc.page_count}"
                    )
                except Exception as exc:
                    db.rollback()
                    failed_count += 1
                    print(f"[FAIL] doc_id={doc.id} error={type(exc).__name__}")
    finally:
        settings.RETRIEVER_BACKEND = previous_backend

    print(
        f"Reindex summary: indexed={indexed_count}, skipped_missing={skipped_missing}, failed={failed_count}"
    )
    return 1 if failed_count else 0


if __name__ == "__main__":
    sys.exit(main())

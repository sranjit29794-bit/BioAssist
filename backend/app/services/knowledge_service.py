import logging
from pathlib import Path
import re

from fastapi import HTTPException, UploadFile, status
from sqlalchemy import or_, select, update
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from app.ai import retriever
from app.database import SessionLocal
from app.models.knowledge import KnowledgeDocument
from app.models.product import Product
from app.models.user import User, new_uuid, utc_now
from app.schemas.knowledge import KnowledgeManualDeleteResponse, KnowledgeManualOut
from app.storage import get_storage
from app.storage.base import PDF_ONLY_EXTENSIONS

logger = logging.getLogger("bioassist.knowledge")

_PREFIX_RE = re.compile(r"^[0-9a-f]{12}_(.+)$")


def _display_file_name(file_path: str) -> str:
    raw = Path(file_path).name
    match = _PREFIX_RE.match(raw)
    return match.group(1) if match else raw


def _short_error(exc: Exception) -> str:
    msg = str(exc).strip().splitlines()[0] if str(exc).strip() else "Ingestion failed"
    short = f"{type(exc).__name__}: {msg}"
    return short[:200]


def _resolve_size_kb(file_path: str) -> int:
    try:
        resolved = get_storage().resolve_relative_path(file_path)
        return max(1, (resolved.stat().st_size + 1023) // 1024)
    except Exception:
        return 0


def serialize_manual(doc: KnowledgeDocument, product: Product | None) -> KnowledgeManualOut:
    """Serialize KnowledgeDocument joined with Product metadata into UI/contract shape."""
    stored_name = Path(doc.file_path).name
    display_name = _display_file_name(doc.file_path)
    chunks = int(doc.chunk_count or 0)
    return KnowledgeManualOut(
        id=doc.id,
        title=doc.title,
        product_id=doc.product_id,
        product_name=product.name if product else "Unknown product",
        product_sku=(product.sku or product.id[:8]) if product else "—",
        version=doc.version,
        file_name=display_name,
        stored_name=stored_name,
        size_kb=_resolve_size_kb(doc.file_path),
        pages=None,
        chunks=chunks,
        chunk_count=chunks,
        status=doc.status,  # type: ignore[arg-type]
        error=doc.error,
        uploaded_at=doc.uploaded_at,
        indexed_at=doc.uploaded_at if doc.status == "indexed" else None,
        url=f"/api/files/manuals/{doc.id}/{stored_name}",
    )


def list_manuals(db: Session) -> list[KnowledgeManualOut]:
    """List all uploaded manuals newest first joined cleanly with Product in one query."""
    rows = db.execute(
        select(KnowledgeDocument, Product)
        .outerjoin(Product, KnowledgeDocument.product_id == Product.id)
        .order_by(KnowledgeDocument.uploaded_at.desc())
    ).all()
    return [serialize_manual(doc, prod) for doc, prod in rows]


def get_manual_or_404(db: Session, doc_id: str) -> tuple[KnowledgeDocument, Product | None]:
    row = db.execute(
        select(KnowledgeDocument, Product)
        .outerjoin(Product, KnowledgeDocument.product_id == Product.id)
        .where(KnowledgeDocument.id == doc_id)
    ).first()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Manual not found")
    return row[0], row[1]


async def create_manual_upload(
    db: Session,
    *,
    admin: User,
    upload: UploadFile,
    product_ref: str,
    title: str,
    version: str,
) -> tuple[KnowledgeManualOut, str]:
    """Validate inputs and PDF file, save locally, and persist an 'uploaded' KnowledgeDocument."""
    clean_title = (title or "").strip()
    clean_version = (version or "").strip() or "v1.0"
    clean_prod = (product_ref or "").strip()

    if not clean_title or len(clean_title) > 255:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Title must be between 1 and 255 characters.",
        )
    if len(clean_version) > 40:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Version must be at most 40 characters.",
        )
    if not clean_prod:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="product_id is required.",
        )

    product = db.scalar(
        select(Product).where(or_(Product.id == clean_prod, Product.sku == clean_prod))
    )
    if not product:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Referenced product does not exist.",
        )

    doc_id = new_uuid()
    storage = get_storage()
    saved = await storage.save_upload(
        "manuals",
        doc_id,
        upload,
        allowed_extensions=PDF_ONLY_EXTENSIONS,
    )
    abs_path = str(storage.resolve_relative_path(saved.relative_path))

    doc = KnowledgeDocument(
        id=doc_id,
        product_id=product.id,
        title=clean_title,
        version=clean_version,
        file_path=saved.relative_path,
        status="uploaded",
        chunk_count=0,
        error=None,
        uploaded_by=admin.id,
        uploaded_at=utc_now(),
    )
    db.add(doc)
    try:
        db.commit()
        db.refresh(doc)
    except Exception:
        storage.delete_relative_path(saved.relative_path)
        db.rollback()
        raise

    return serialize_manual(doc, product), abs_path


def run_ingestion_task(
    doc_id: str,
    abs_file_path: str,
    title: str,
    product_name: str,
    bind_engine: Engine | None = None,
) -> None:
    """Background task updating manual status uploaded -> processing -> indexed|failed."""
    session_factory = (
        sessionmaker(autocommit=False, autoflush=False, bind=bind_engine, class_=Session)
        if bind_engine is not None
        else SessionLocal
    )

    with session_factory() as db:
        doc = db.get(KnowledgeDocument, doc_id)
        if not doc:
            return
        doc.status = "processing"
        doc.error = None
        db.add(doc)
        db.commit()

        try:
            chunk_count = int(retriever.ingest_manual(doc_id, abs_file_path, title, product_name))
            doc.status = "indexed"
            doc.chunk_count = max(0, chunk_count)
            doc.error = None
            db.add(doc)
            db.commit()
        except Exception as exc:
            db.rollback()
            logger.warning("Manual ingestion failed for %s: %s", doc_id, type(exc).__name__)
            doc_retry = db.get(KnowledgeDocument, doc_id)
            if doc_retry:
                doc_retry.status = "failed"
                doc_retry.chunk_count = 0
                doc_retry.error = _short_error(exc)
                db.add(doc_retry)
                db.commit()


def delete_manual_record(db: Session, doc_id: str) -> KnowledgeManualDeleteResponse:
    """Delete vector entries, stored PDF, and database record; surface warning if vector delete fails."""
    doc, _ = get_manual_or_404(db, doc_id)
    warning: str | None = None

    try:
        retriever.delete_manual(doc.id)
    except Exception as exc:
        logger.warning("Vector delete failed for %s: %s", doc.id, type(exc).__name__)
        warning = f"Vector cleanup warning: {type(exc).__name__}"

    try:
        get_storage().delete_relative_path(doc.file_path)
    except HTTPException:
        pass

    deleted_id = doc.id
    db.delete(doc)
    db.commit()
    return KnowledgeManualDeleteResponse(id=deleted_id, warning=warning)


def mark_interrupted_jobs_failed(bind_engine: Engine | None = None) -> int:
    """Mark any knowledge_documents left in 'processing' after server restart as 'failed'."""
    session_factory = (
        sessionmaker(autocommit=False, autoflush=False, bind=bind_engine, class_=Session)
        if bind_engine is not None
        else SessionLocal
    )
    try:
        with session_factory() as db:
            result = db.execute(
                update(KnowledgeDocument)
                .where(KnowledgeDocument.status == "processing")
                .values(status="failed", error="Interrupted by restart")
            )
            db.commit()
            return int(result.rowcount or 0)
    except Exception as exc:
        logger.warning("Startup knowledge job recovery skipped: %s", type(exc).__name__)
        return 0

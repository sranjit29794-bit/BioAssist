import inspect
import logging
import os
from pathlib import Path
import re
import tempfile

from fastapi import HTTPException, UploadFile, status
from sqlalchemy import func, or_, select, update
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from app.ai import llm, retriever
from app.config import get_settings
from app.database import SessionLocal, open_rag_db, use_rag_db
from app.models.knowledge import KnowledgeDocument
from app.models.knowledge_chunk import KnowledgeChunk
from app.models.product import Product
from app.models.user import User, new_uuid, utc_now
from app.schemas.knowledge import (
    ExtractedProductFields,
    ExtractedProductSpec,
    KnowledgeExtractProductResponse,
    KnowledgeManualDeleteResponse,
    KnowledgeManualOut,
    KnowledgeStatsOut,
)
from app.storage import get_storage
from app.storage.base import PDF_ONLY_EXTENSIONS, read_validated_upload

logger = logging.getLogger("bioassist.knowledge")

_PREFIX_RE = re.compile(r"^[0-9a-f]{12}_(.+)$")
_IN_PROGRESS_STATUSES = (
    "uploaded",
    "extracting",
    "chunking",
    "embedding",
    "indexing",
    "processing",
)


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


def serialize_manual(
    doc: KnowledgeDocument,
    product: Product | None,
    uploader: User | None = None,
) -> KnowledgeManualOut:
    """Serialize KnowledgeDocument joined with Product and uploader metadata."""
    stored_name = Path(doc.file_path).name
    display_name = _display_file_name(doc.file_path)
    chunks = int(doc.chunk_count or 0)
    return KnowledgeManualOut(
        id=doc.id,
        title=doc.title,
        document_type=doc.document_type or "Operator Manual",
        product_id=doc.product_id,
        product_name=product.name if product else "Unknown product",
        product_sku=(product.sku or product.id[:8]) if product else "—",
        version=doc.version,
        is_active=bool(doc.is_active),
        file_name=display_name,
        stored_name=stored_name,
        size_kb=_resolve_size_kb(doc.file_path),
        pages=doc.page_count,
        chunks=chunks,
        chunk_count=chunks,
        status=doc.status,  # type: ignore[arg-type]
        error=doc.error,
        uploaded_by_name=uploader.name if uploader else None,
        uploaded_at=doc.uploaded_at,
        indexed_at=doc.indexed_at or (doc.uploaded_at if doc.status == "indexed" else None),
        url=f"/api/files/manuals/{doc.id}/{stored_name}",
    )


def list_manuals_with_stats(db: Session) -> tuple[list[KnowledgeManualOut], KnowledgeStatsOut]:
    """List all uploaded manuals newest first together with live DB knowledge stats."""
    rows = db.execute(
        select(KnowledgeDocument, Product, User)
        .outerjoin(Product, KnowledgeDocument.product_id == Product.id)
        .outerjoin(User, KnowledgeDocument.uploaded_by == User.id)
        .order_by(KnowledgeDocument.uploaded_at.desc())
    ).all()
    items = [serialize_manual(doc, prod, uploader) for doc, prod, uploader in rows]

    total_products = int(db.scalar(select(func.count()).select_from(Product)) or 0)
    indexed_docs = [item for item in items if item.status == "indexed"]
    failed_docs = [item for item in items if item.status == "failed"]
    processing_docs = [item for item in items if item.status in _IN_PROGRESS_STATUSES]

    stats = KnowledgeStatsOut(
        total_products=total_products,
        total_documents=len(items),
        indexed_documents=len(indexed_docs),
        indexed_chunks=sum(item.chunk_count for item in indexed_docs),
        failed_documents=len(failed_docs),
        processing_documents=len(processing_docs),
    )
    return items, stats


def list_manuals(db: Session) -> list[KnowledgeManualOut]:
    """List all uploaded manuals newest first joined cleanly with Product."""
    items, _ = list_manuals_with_stats(db)
    return items


def get_manual_or_404(db: Session, doc_id: str) -> tuple[KnowledgeDocument, Product | None]:
    row = db.execute(
        select(KnowledgeDocument, Product)
        .outerjoin(Product, KnowledgeDocument.product_id == Product.id)
        .where(KnowledgeDocument.id == doc_id)
    ).first()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Manual not found")
    return row[0], row[1]


async def extract_product_from_upload(db: Session, upload: UploadFile) -> KnowledgeExtractProductResponse:
    """Validate an uploaded PDF manual, extract text, and invoke Gemini for product metadata."""
    display_name, _stored, data = await read_validated_upload(
        upload, allowed_extensions=PDF_ONLY_EXTENSIONS
    )
    fd, tmp_path = tempfile.mkstemp(suffix=".pdf")
    os.close(fd)
    try:
        Path(tmp_path).write_bytes(data)
        from app.ai.rag import ingest as rag_ingest

        try:
            pages, total_pages = rag_ingest.extract_pages_with_total(tmp_path)
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Could not extract readable text from PDF: {exc}",
            ) from exc

        combined_excerpt = "\n\n".join(
            f"[Page {page_no}]\n{text}" for page_no, text in pages[:6]
        )
        try:
            extracted_raw = llm.extract_product_from_text(combined_excerpt, file_name=display_name)
        except llm.LLMServiceError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=str(exc),
            ) from exc
    finally:
        Path(tmp_path).unlink(missing_ok=True)

    categories = [
        cat
        for cat in db.scalars(select(Product.category).distinct().order_by(Product.category.asc())).all()
        if cat
    ]
    return KnowledgeExtractProductResponse(
        file_name=display_name,
        page_count=total_pages,
        extracted=ExtractedProductFields(
            name=extracted_raw.get("name", ""),
            model_number=extracted_raw.get("model_number", ""),
            manufacturer=extracted_raw.get("manufacturer", ""),
            sku=extracted_raw.get("sku", ""),
            category=extracted_raw.get("category", ""),
            description=extracted_raw.get("description", ""),
            specs=[
                ExtractedProductSpec(label=row["label"], value=row["value"])
                for row in extracted_raw.get("specs", [])
            ],
        ),
        existing_categories=categories,
    )


async def create_manual_upload(
    db: Session,
    *,
    admin: User,
    upload: UploadFile,
    product_ref: str,
    title: str,
    version: str,
    document_type: str = "Operator Manual",
) -> tuple[KnowledgeManualOut, str]:
    """Validate inputs and PDF file, save locally, and persist an 'uploaded' KnowledgeDocument."""
    clean_title = (title or "").strip()
    clean_version = (version or "").strip() or "v1.0"
    clean_doc_type = (document_type or "").strip() or "Operator Manual"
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
    if len(clean_doc_type) > 60:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Document type must be at most 60 characters.",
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
        document_type=clean_doc_type,
        version=clean_version,
        file_path=saved.relative_path,
        status="uploaded",
        is_active=True,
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

    return serialize_manual(doc, product, admin), abs_path


def run_ingestion_task(
    doc_id: str,
    abs_file_path: str,
    title: str,
    product_name: str,
    bind_engine: Engine | None = None,
) -> None:
    """Background task updating manual status across extracting -> chunking -> embedding -> indexing -> indexed|failed."""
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

        product_id = doc.product_id
        version = doc.version
        doc_type = doc.document_type or "Operator Manual"
        is_active = bool(doc.is_active)

        def _update_stage(stage: str) -> None:
            if stage not in ("extracting", "chunking", "embedding", "indexing"):
                return
            current = db.get(KnowledgeDocument, doc_id)
            if current:
                current.status = stage
                db.add(current)
                db.commit()

        try:
            with use_rag_db(db):
                if get_settings().RETRIEVER_BACKEND.strip().lower() == "real":
                    from app.ai.rag import ingest as rag_ingest

                    result = rag_ingest.ingest_manual_detailed(
                        doc_id,
                        abs_file_path,
                        title,
                        product_name,
                        product_id=product_id,
                        version=version,
                        document_type=doc_type,
                        active_status=is_active,
                        status_callback=_update_stage,
                    )
                    chunk_count = int(result["chunk_count"])
                    page_count = int(result["page_count"])
                else:
                    sig = inspect.signature(retriever.ingest_manual)
                    params = sig.parameters
                    has_kwargs = any(p.kind == inspect.Parameter.VAR_KEYWORD for p in params.values())
                    extra_kwargs = {}
                    for k_name, k_val in (
                        ("product_id", product_id),
                        ("version", version),
                        ("document_type", doc_type),
                        ("active_status", is_active),
                        ("status_callback", _update_stage),
                    ):
                        if has_kwargs or k_name in params:
                            extra_kwargs[k_name] = k_val
                    chunk_count = int(
                        retriever.ingest_manual(
                            doc_id,
                            abs_file_path,
                            title,
                            product_name,
                            **extra_kwargs,
                        )
                    )
                    page_count = None

            doc_done = db.get(KnowledgeDocument, doc_id)
            if doc_done:
                doc_done.status = "indexed"
                doc_done.chunk_count = max(0, chunk_count)
                if page_count is not None:
                    doc_done.page_count = page_count
                doc_done.indexed_at = utc_now()
                doc_done.error = None
                db.add(doc_done)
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


def set_manual_active_status(db: Session, doc_id: str, is_active: bool) -> KnowledgeManualOut:
    """Activate or deactivate a document version and sync active_status in ChromaDB."""
    doc, product = get_manual_or_404(db, doc_id)
    doc.is_active = bool(is_active)
    db.add(doc)
    db.commit()
    db.refresh(doc)
    try:
        with use_rag_db(db):
            retriever.set_manual_active(doc.id, bool(doc.is_active))
    except Exception as exc:
        logger.warning("Vector active_status sync skipped for %s: %s", doc.id, type(exc).__name__)
    uploader = db.get(User, doc.uploaded_by) if doc.uploaded_by else None
    return serialize_manual(doc, product, uploader)


def prepare_reindex_manual(db: Session, doc_id: str) -> tuple[KnowledgeManualOut, str]:
    """Verify manual file exists on disk and reset status to 'uploaded' for background re-indexing."""
    doc, product = get_manual_or_404(db, doc_id)
    storage = get_storage()
    resolved = storage.resolve_relative_path(doc.file_path)
    doc.status = "uploaded"
    doc.error = None
    db.add(doc)
    db.commit()
    db.refresh(doc)
    uploader = db.get(User, doc.uploaded_by) if doc.uploaded_by else None
    return serialize_manual(doc, product, uploader), str(resolved)


def delete_manual_record(db: Session, doc_id: str) -> KnowledgeManualDeleteResponse:
    """Delete vector entries, stored PDF, and database record; surface warning if vector delete fails."""
    doc, _ = get_manual_or_404(db, doc_id)
    warning: str | None = None

    try:
        with use_rag_db(db):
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


def ensure_upload_dir() -> None:
    """Create configured UPLOAD_DIR (including mounted Railway volumes like /data/uploads) on startup."""
    try:
        settings = get_settings()
        if settings.STORAGE_BACKEND.strip().lower() == "local":
            get_storage()
    except Exception as exc:
        logger.warning("Startup upload directory check skipped: %s", type(exc).__name__)


def ensure_model_cache_dirs() -> None:
    """Propagate and create runtime HuggingFace / PaddleX cache dirs (e.g. under /data on Railway)."""
    settings = get_settings()
    if settings.OCR_DISABLE_MODEL_SOURCE_CHECK:
        os.environ.setdefault("PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK", "True")

    for env_var, configured_path in (
        ("HF_HOME", settings.HF_HOME),
        ("PADDLE_PDX_CACHE_HOME", settings.PADDLE_PDX_CACHE_HOME),
    ):
        value = (configured_path or os.environ.get(env_var, "")).strip()
        if not value:
            continue
        os.environ[env_var] = value
        try:
            Path(value).expanduser().mkdir(parents=True, exist_ok=True)
        except Exception as exc:
            logger.warning("Startup cache directory check skipped for %s: %s", env_var, type(exc).__name__)


def mark_interrupted_jobs_failed(bind_engine: Engine | None = None) -> int:
    """Mark any knowledge_documents left mid-pipeline after restart as 'failed'."""
    active_stages = ("extracting", "chunking", "embedding", "indexing", "processing")
    try:
        if bind_engine is not None:
            factory = sessionmaker(autocommit=False, autoflush=False, bind=bind_engine, class_=Session)
            with factory() as db:
                result = db.execute(
                    update(KnowledgeDocument)
                    .where(KnowledgeDocument.status.in_(active_stages))
                    .values(status="failed", error="Interrupted by restart")
                )
                db.commit()
                return int(result.rowcount or 0)
        with open_rag_db() as db:
            result = db.execute(
                update(KnowledgeDocument)
                .where(KnowledgeDocument.status.in_(active_stages))
                .values(status="failed", error="Interrupted by restart")
            )
            db.commit()
            return int(result.rowcount or 0)
    except Exception as exc:
        logger.warning("Startup knowledge job recovery skipped: %s", type(exc).__name__)
        return 0


def verify_indexed_manuals_integrity(bind_engine: Engine | None = None) -> int:
    """Flag any 'indexed' manual whose PDF file or pgvector chunks are missing as 'failed' ('Re-upload required')."""

    def _run_check(db: Session) -> int:
        indexed_docs = db.scalars(
            select(KnowledgeDocument).where(KnowledgeDocument.status == "indexed")
        ).all()
        if not indexed_docs:
            return 0

        chunk_counts = {
            doc_id: int(cnt)
            for doc_id, cnt in db.execute(
                select(KnowledgeChunk.document_id, func.count()).group_by(KnowledgeChunk.document_id)
            ).all()
        }
        storage = get_storage()
        is_local = get_settings().STORAGE_BACKEND.strip().lower() == "local"

        updated = 0
        for doc in indexed_docs:
            has_vectors = chunk_counts.get(doc.id, 0) > 0
            has_file = True
            if is_local:
                try:
                    storage.resolve_relative_path(doc.file_path)
                except Exception:
                    has_file = False

            if not has_file or not has_vectors:
                doc.status = "failed"
                doc.chunk_count = 0
                doc.error = "Re-upload required"
                db.add(doc)
                updated += 1

        if updated:
            db.commit()
        return updated

    try:
        if bind_engine is not None:
            factory = sessionmaker(autocommit=False, autoflush=False, bind=bind_engine, class_=Session)
            with factory() as db:
                return _run_check(db)
        with open_rag_db() as db:
            return _run_check(db)
    except Exception as exc:
        logger.warning("Startup indexed manual verification skipped: %s", type(exc).__name__)
        return 0

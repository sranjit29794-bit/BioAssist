import asyncio
import logging
from pathlib import Path
import re

from fastapi import HTTPException, UploadFile, status
from fastapi.concurrency import run_in_threadpool
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai import ocr
from app.models.user import User, new_uuid, utc_now
from app.models.validation import ValidationDocument
from app.schemas.document import DocumentFieldOut, ValidationDocumentOut
from app.storage import get_storage
from app.storage.base import ALLOWED_EXTENSIONS

logger = logging.getLogger("bioassist.documents")

ALLOWED_DOC_TYPES = tuple(ocr.MANDATORY_FIELDS.keys())
OCR_TIMEOUT_SECONDS = 60.0

_FIELD_LABELS: dict[str, str] = {
    "company_name": "Company name",
    "gstin": "GSTIN",
    "registration_date": "Registration date",
    "address": "Address",
    "license_number": "Licence number",
    "issue_date": "Issue date",
    "valid_until": "Valid until",
    "pan_number": "PAN number",
    "authorized_signatory": "Authorized signatory",
    "agreement_date": "Agreement date",
    "signatory_name": "Signatory name",
    "signature": "Signature",
}

_PREFIX_RE = re.compile(r"^[0-9a-f]{12}_(.+)$")


def _resolve_size_kb(file_path: str) -> int:
    try:
        resolved = get_storage().resolve_relative_path(file_path)
        return max(1, (resolved.stat().st_size + 1023) // 1024)
    except Exception:
        return 0


def _build_ui_fields(doc_type: str, extracted: dict) -> list[DocumentFieldOut]:
    required = ocr.MANDATORY_FIELDS.get(doc_type, list(extracted.keys()))
    items: list[DocumentFieldOut] = []
    for key in required:
        val = extracted.get(key)
        found = bool(val)
        items.append(
            DocumentFieldOut(
                label=_FIELD_LABELS.get(key, key.replace("_", " ").title()),
                value=str(val) if found else "—",
                found=found,
            )
        )
    return items


def serialize_document(doc: ValidationDocument) -> ValidationDocumentOut:
    """Serialize ValidationDocument with UI fields list (`label`, `value`, `found`) and raw maps."""
    stored_name = Path(doc.file_path).name
    extracted = dict(doc.extracted or {})
    missing = list(doc.missing_fields or [])
    return ValidationDocumentOut(
        id=doc.id,
        name=doc.file_name,
        doc_type=doc.doc_type,
        status=doc.status,  # type: ignore[arg-type]
        size_kb=_resolve_size_kb(doc.file_path),
        uploaded_at=doc.created_at,
        fields=_build_ui_fields(doc.doc_type, extracted),
        extracted=extracted,
        missing_fields=missing,
        url=f"/api/files/documents/{doc.user_id}/{doc.id}/{stored_name}",
    )


def list_user_documents(db: Session, user: User) -> list[ValidationDocumentOut]:
    """List validation documents owned by `user`, newest first."""
    docs = db.scalars(
        select(ValidationDocument)
        .where(ValidationDocument.user_id == user.id)
        .order_by(ValidationDocument.created_at.desc())
    ).all()
    return [serialize_document(doc) for doc in docs]


def get_user_document_or_404(db: Session, user: User, doc_id: str) -> ValidationDocumentOut:
    """Fetch a single validation document owned by `user`; returns 404 on other users' docs."""
    doc = db.scalar(
        select(ValidationDocument).where(
            ValidationDocument.id == doc_id,
            ValidationDocument.user_id == user.id,
        )
    )
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    return serialize_document(doc)


async def upload_and_validate_document(
    db: Session,
    *,
    user: User,
    upload: UploadFile,
    doc_type: str,
) -> ValidationDocumentOut:
    """Save compliance upload, run OCR validation in a threadpool with 60s timeout, and store result."""
    clean_type = (doc_type or "").strip()
    if clean_type not in ocr.MANDATORY_FIELDS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Invalid doc_type. Allowed: {', '.join(ALLOWED_DOC_TYPES)}.",
        )

    doc_id = new_uuid()
    storage = get_storage()
    saved = await storage.save_upload(
        "documents",
        f"{user.id}/{doc_id}",
        upload,
        allowed_extensions=ALLOWED_EXTENSIONS,
    )
    abs_path = str(storage.resolve_relative_path(saved.relative_path))

    try:
        result = await asyncio.wait_for(
            run_in_threadpool(ocr.validate_document, abs_path, clean_type),
            timeout=OCR_TIMEOUT_SECONDS,
        )
    except asyncio.TimeoutError:
        storage.delete_relative_path(saved.relative_path)
        logger.warning("OCR validation timed out for doc %s", doc_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Document analysis timed out.",
        )
    except Exception as exc:
        storage.delete_relative_path(saved.relative_path)
        logger.warning("OCR validation failed for doc %s: %s", doc_id, type(exc).__name__)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Document analysis failed.",
        )

    extracted = dict(result.get("extracted") or {})
    missing_fields = list(result.get("missing_fields") or [])
    doc_status = "complete" if result.get("status") == "complete" and not missing_fields else "incomplete"

    doc = ValidationDocument(
        id=doc_id,
        user_id=user.id,
        doc_type=clean_type,
        file_name=saved.name,
        file_path=saved.relative_path,
        extracted=extracted,
        missing_fields=missing_fields,
        status=doc_status,
        created_at=utc_now(),
    )
    db.add(doc)
    try:
        db.commit()
        db.refresh(doc)
    except Exception:
        storage.delete_relative_path(saved.relative_path)
        db.rollback()
        raise

    return serialize_document(doc)

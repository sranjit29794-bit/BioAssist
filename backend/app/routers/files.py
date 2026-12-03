import mimetypes
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models.knowledge import KnowledgeDocument
from app.models.ticket import Ticket
from app.models.user import User
from app.models.validation import ValidationDocument
from app.storage import get_storage

router = APIRouter(prefix="/files", tags=["files"])


@router.get("/tickets/{entity_id}/{file_name}")
def download_ticket_file(
    entity_id: str,
    file_name: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FileResponse:
    """Serve stored ticket attachments to ticket owners or ADMIN users."""
    ticket = db.scalar(
        select(Ticket).where(or_(Ticket.id == entity_id, Ticket.ticket_no == entity_id))
    )
    if not ticket:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")
    if current_user.role != "ADMIN" and ticket.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")

    allowed_names = {
        item.get("stored_name") or item.get("name")
        for item in (ticket.attachments or [])
        if isinstance(item, dict)
    }
    if file_name not in allowed_names:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")

    path = get_storage().resolve_local_path("tickets", ticket.id, file_name)
    return _file_response(path)


@router.get("/manuals/{doc_id}/{file_name}")
def download_manual_file(
    doc_id: str,
    file_name: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FileResponse:
    """Serve stored product manual PDFs to ADMIN users only."""
    if current_user.role != "ADMIN":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")

    doc = db.get(KnowledgeDocument, doc_id)
    if not doc or Path(doc.file_path).name != file_name:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")

    path = get_storage().resolve_local_path("manuals", doc.id, file_name)
    return _file_response(path)


@router.get("/documents/{user_id}/{doc_id}/{file_name}")
@router.get("/documents/{doc_id}/{file_name}")
def download_validation_document_file(
    doc_id: str,
    file_name: str,
    user_id: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FileResponse:
    """Serve stored compliance documents to the owning distributor or ADMIN users."""
    doc = db.get(ValidationDocument, doc_id)
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")
    if user_id is not None and doc.user_id != user_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")
    if current_user.role != "ADMIN" and doc.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")
    if Path(doc.file_path).name != file_name:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")

    path = get_storage().resolve_relative_path(doc.file_path)
    return _file_response(path)


def _file_response(path: Path) -> FileResponse:
    media_type, _ = mimetypes.guess_type(path.name)
    return FileResponse(
        path=path,
        media_type=media_type or "application/octet-stream",
        filename=path.name,
        content_disposition_type="attachment",
    )

import mimetypes
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models.ticket import Ticket
from app.models.user import User
from app.storage import get_storage

router = APIRouter(prefix="/files", tags=["files"])

SUPPORTED_FILE_KINDS = {"tickets"}


@router.get("/{kind}/{entity_id}/{file_name}")
def download_protected_file(
    kind: str,
    entity_id: str,
    file_name: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FileResponse:
    """Serve stored attachments strictly to authenticated owners or ADMIN users."""
    if kind not in SUPPORTED_FILE_KINDS:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")

    if kind == "tickets":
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
        resolved_entity_id = ticket.id
    else:
        resolved_entity_id = entity_id

    storage = get_storage()
    path = storage.resolve_local_path(kind, resolved_entity_id, file_name)
    media_type, _ = mimetypes.guess_type(path.name)
    return FileResponse(
        path=path,
        media_type=media_type or "application/octet-stream",
        filename=path.name,
        content_disposition_type="attachment",
    )

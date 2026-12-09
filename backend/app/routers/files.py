import mimetypes
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.responses import FileResponse, StreamingResponse
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models.knowledge import KnowledgeDocument
from app.models.product import Product
from app.models.product_video import ProductVideo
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
    """Serve stored product manual PDFs via /files/manuals to ADMIN users only."""
    if current_user.role != "ADMIN":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")

    doc = db.get(KnowledgeDocument, doc_id)
    if not doc or Path(doc.file_path).name != file_name:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")

    path = get_storage().resolve_local_path("manuals", doc.id, file_name)
    return _file_response(path)


@router.get("/videos/{product_id}/{file_name}")
def stream_local_product_video(
    product_id: str,
    file_name: str,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    """Stream local product instructional video with HTTP Byte Range support for <video> players."""
    product = db.get(Product, product_id)
    if not product or (current_user.role != "ADMIN" and product.status != "active"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Video not found")

    video = db.scalar(select(ProductVideo).where(ProductVideo.product_id == product.id))
    if not video or video.storage_backend != "local" or Path(video.storage_path).name != file_name:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Video not found")

    path = get_storage().resolve_local_path("videos", product.id, file_name)
    file_size = path.stat().st_size
    media_type = video.mime_type or "video/mp4"
    range_header = request.headers.get("range")

    if range_header and range_header.startswith("bytes="):
        try:
            byte_range = range_header.replace("bytes=", "").split(",")[0].strip()
            start_str, end_str = byte_range.split("-", 1)
            start = int(start_str) if start_str else 0
            end = int(end_str) if end_str else file_size - 1
            start = max(0, min(start, file_size - 1))
            end = max(start, min(end, file_size - 1))
        except ValueError:
            raise HTTPException(status_code=status.HTTP_416_REQUESTED_RANGE_NOT_SATISFIABLE)

        chunk_len = end - start + 1

        def _iter_range():
            with open(path, "rb") as fh:
                fh.seek(start)
                remaining = chunk_len
                while remaining > 0:
                    data = fh.read(min(256 * 1024, remaining))
                    if not data:
                        break
                    remaining -= len(data)
                    yield data

        return StreamingResponse(
            _iter_range(),
            status_code=status.HTTP_206_PARTIAL_CONTENT,
            media_type=media_type,
            headers={
                "Content-Range": f"bytes {start}-{end}/{file_size}",
                "Accept-Ranges": "bytes",
                "Content-Length": str(chunk_len),
                "Content-Disposition": f'inline; filename="{video.original_filename}"',
            },
        )

    return FileResponse(
        path=path,
        media_type=media_type,
        filename=video.original_filename,
        content_disposition_type="inline",
        headers={"Accept-Ranges": "bytes"},
    )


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

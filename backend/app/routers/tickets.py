from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session
from starlette.datastructures import UploadFile

from app.database import get_db
from app.deps import get_current_user, require_role
from app.models.ticket import Ticket
from app.models.user import User, new_uuid
from app.schemas.ticket import (
    TicketAdminUpdatePayload,
    TicketCommentPayload,
    TicketCreatePayload,
    TicketListResponse,
    TicketOut,
    TicketReplyPayload,
    TicketThreadEntry,
)
from app.services import ticket_service
from app.storage import get_storage

router = APIRouter(prefix="/tickets", tags=["tickets"])


@router.get("", response_model=TicketListResponse)
def list_tickets(
    status_filter: str | None = Query(default=None, alias="status"),
    priority: str | None = Query(default=None),
    category: str | None = Query(default=None),
    q: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TicketListResponse:
    """List support tickets (own tickets for distributors; all tickets for admins)."""
    owner_id = None if current_user.role == "ADMIN" else current_user.id
    items = ticket_service.list_tickets(
        db,
        owner_id=owner_id,
        status_filter=status_filter,
        priority_filter=priority,
        category_filter=category,
        q=q,
    )
    return TicketListResponse(items=items, total=len(items))


@router.post("", response_model=TicketOut, status_code=status.HTTP_201_CREATED)
async def create_ticket(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TicketOut:
    """Create a support ticket from JSON or multipart/form-data with optional validated files."""
    content_type = (request.headers.get("content-type") or "").lower()

    if "multipart/form-data" in content_type:
        form = await request.form()
        payload = TicketCreatePayload(
            subject=str(form.get("subject") or ""),
            description=str(form.get("description") or ""),
            priority=str(form.get("priority") or "medium"),  # type: ignore[arg-type]
            category=str(form.get("category") or "Other"),
            product_id=str(form.get("product_id")) if form.get("product_id") else None,
        )
        uploads = [
            item
            for item in [*form.getlist("files"), *form.getlist("attachments")]
            if isinstance(item, UploadFile) and item.filename
        ]

        pre_ticket_id = new_uuid()
        storage = get_storage()
        saved_meta: list[dict] = []
        try:
            for upload in uploads:
                saved = await storage.save_upload("tickets", pre_ticket_id, upload)
                saved_meta.append(
                    {
                        "name": saved.name,
                        "stored_name": saved.stored_name,
                        "size_kb": saved.size_kb,
                        "url": f"/api/files/tickets/{pre_ticket_id}/{saved.stored_name}",
                    }
                )
        except Exception:
            for meta in saved_meta:
                storage.delete_file("tickets", pre_ticket_id, meta["stored_name"])
            raise

        # Allocate ticket with predetermined UUID if files were saved so path matches ticket.id
        ticket_no = ticket_service.generate_next_ticket_no(db)
        product = ticket_service._resolve_product(db, payload.product_id)
        from app.models.ticket import TicketUpdate
        from app.models.user import utc_now

        now = utc_now()
        ticket = Ticket(
            id=pre_ticket_id,
            ticket_no=ticket_no,
            user_id=current_user.id,
            product_id=product.id if product else None,
            category=payload.category.strip(),
            priority=payload.priority,
            subject=payload.subject.strip(),
            description=payload.description.strip(),
            status="open",
            attachments=saved_meta,
            created_at=now,
            updated_at=now,
        )
        db.add(ticket)
        db.flush()
        db.add(
            TicketUpdate(
                ticket_id=ticket.id,
                author_id=current_user.id,
                message="Ticket submitted",
                new_status="open",
                created_at=now,
            )
        )
        db.commit()
        db.refresh(ticket)
        return ticket_service.serialize_ticket(db, ticket)

    raw_json = await request.json()
    payload = TicketCreatePayload.model_validate(raw_json)
    json_attachments: list[dict] = []
    for entry in payload.attachments:
        if isinstance(entry, dict) and entry.get("name"):
            json_attachments.append(
                {
                    "name": str(entry["name"]),
                    "size_kb": int(entry.get("size_kb") or 0),
                }
            )
        elif isinstance(entry, str) and entry.strip():
            json_attachments.append({"name": entry.strip(), "size_kb": 0})

    ticket = ticket_service.create_ticket(
        db,
        user=current_user,
        subject=payload.subject,
        description=payload.description,
        priority=payload.priority,
        category=payload.category,
        product_id=payload.product_id,
        attachments=json_attachments,
    )
    return ticket_service.serialize_ticket(db, ticket)


@router.get("/{ticket_id}", response_model=TicketOut)
def get_ticket(
    ticket_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TicketOut:
    """Retrieve a single ticket if owned by the distributor or requested by an admin."""
    ticket = ticket_service.get_ticket_or_404(db, ticket_id, requester=current_user)
    return ticket_service.serialize_ticket(db, ticket)


@router.post("/{ticket_id}/comments", response_model=TicketThreadEntry, status_code=status.HTTP_201_CREATED)
def add_ticket_comment(
    ticket_id: str,
    payload: TicketCommentPayload,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TicketThreadEntry:
    """Post a follow-up comment on an owned ticket (or any ticket as ADMIN)."""
    ticket = ticket_service.get_ticket_or_404(db, ticket_id, requester=current_user)
    return ticket_service.add_comment(db, ticket=ticket, author=current_user, body=payload.resolve_body())


@router.patch("/{ticket_id}", response_model=TicketOut)
@router.put("/{ticket_id}", response_model=TicketOut)
def update_ticket_admin(
    ticket_id: str,
    payload: TicketAdminUpdatePayload,
    admin: User = Depends(require_role("ADMIN")),
    db: Session = Depends(get_db),
) -> TicketOut:
    """Update ticket status, assignee, priority, or add an admin reply (ADMIN only)."""
    ticket = ticket_service.get_ticket_or_404(db, ticket_id, requester=admin, admin_route=True)
    return ticket_service.admin_update_ticket(db, ticket=ticket, admin=admin, payload=payload)


@router.post("/{ticket_id}/replies", response_model=TicketOut, status_code=status.HTTP_201_CREATED)
def add_support_reply(
    ticket_id: str,
    payload: TicketReplyPayload,
    admin: User = Depends(require_role("ADMIN")),
    db: Session = Depends(get_db),
) -> TicketOut:
    """Post an official support reply and optional status update on a ticket (ADMIN only)."""
    body = payload.resolve_body()
    if not body:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Reply message must not be empty.",
        )
    ticket = ticket_service.get_ticket_or_404(db, ticket_id, requester=admin, admin_route=True)
    return ticket_service.admin_update_ticket(
        db,
        ticket=ticket,
        admin=admin,
        payload=TicketAdminUpdatePayload(status=payload.status, reply=body),
    )

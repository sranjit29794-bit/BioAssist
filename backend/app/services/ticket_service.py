from pathlib import Path
from fastapi import HTTPException, status
from sqlalchemy import func, or_, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.product import Product
from app.models.ticket import Ticket, TicketUpdate
from app.models.user import User, utc_now
from app.schemas.ticket import (
    TicketAdminUpdatePayload,
    TicketAttachmentOut,
    TicketOut,
    TicketThreadEntry,
    TicketTimelineEntry,
    TicketUpdateEntry,
)

ALLOWED_STATUS_TRANSITIONS: dict[str, set[str]] = {
    "open": {"open", "in_progress"},
    "in_progress": {"in_progress", "resolved"},
    "resolved": {"resolved", "in_progress"},
}

DEFAULT_SUPPORT_TEAM = [
    "Nadia Vance",
    "Dr. Kaito Takahashi",
    "Elena Lindqvist",
    "Marcus Chen",
]

_SYSTEM_UPDATE_PREFIXES = (
    "Ticket submitted",
    "Status updated to ",
    "Assigned to ",
)


def _is_system_note(message: str, new_status: str | None) -> bool:
    if not message:
        return True
    if message == "Ticket submitted":
        return True
    if new_status is not None and any(message.startswith(p) for p in _SYSTEM_UPDATE_PREFIXES):
        return True
    if message.startswith("Assigned to "):
        return True
    return False


def generate_next_ticket_no(db: Session) -> str:
    """Generate sequential TKT-XXXX numbers using Postgres sequence or locked max+1 fallback."""
    dialect = db.bind.dialect.name if db.bind is not None else ""
    if dialect == "postgresql":
        seq_val = db.execute(text("SELECT nextval('ticket_no_seq')")).scalar_one()
        candidate = f"TKT-{int(seq_val):04d}"
        while db.scalar(select(Ticket.id).where(Ticket.ticket_no == candidate)):
            seq_val = db.execute(text("SELECT nextval('ticket_no_seq')")).scalar_one()
            candidate = f"TKT-{int(seq_val):04d}"
        return candidate

    existing_nos = db.scalars(select(Ticket.ticket_no)).all()
    max_num = 0
    for code in existing_nos:
        if code and code.startswith("TKT-"):
            suffix = code[4:]
            if suffix.isdigit():
                max_num = max(max_num, int(suffix))
    next_num = max_num + 1
    candidate = f"TKT-{next_num:04d}"
    while db.scalar(select(Ticket.id).where(Ticket.ticket_no == candidate)):
        next_num += 1
        candidate = f"TKT-{next_num:04d}"
    return candidate


def _resolve_product(db: Session, product_id: str | None) -> Product | None:
    if not product_id or not str(product_id).strip():
        return None
    cleaned = str(product_id).strip()
    product = db.scalar(select(Product).where(or_(Product.id == cleaned, Product.sku == cleaned)))
    if not product:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Invalid product_id")
    return product


def _serialize_attachments(ticket: Ticket) -> list[TicketAttachmentOut]:
    items: list[TicketAttachmentOut] = []
    for raw in ticket.attachments or []:
        if isinstance(raw, dict):
            name = str(raw.get("name") or "attachment")
            stored_name = raw.get("stored_name")
            size_kb = int(raw.get("size_kb") or 0)
            url = raw.get("url")
            if stored_name and not url:
                url = f"/api/files/tickets/{ticket.id}/{stored_name}"
            items.append(
                TicketAttachmentOut(
                    name=name,
                    stored_name=stored_name,
                    size_kb=size_kb,
                    url=url,
                )
            )
        elif isinstance(raw, str) and raw.strip():
            items.append(TicketAttachmentOut(name=Path(raw).name, size_kb=0))
    return items


def serialize_ticket(db: Session, ticket: Ticket) -> TicketOut:
    """Serialize a Ticket with distributor metadata, product name, timeline, and conversation thread."""
    owner = db.get(User, ticket.user_id)
    product = db.get(Product, ticket.product_id) if ticket.product_id else None
    updates = db.scalars(
        select(TicketUpdate)
        .where(TicketUpdate.ticket_id == ticket.id)
        .order_by(TicketUpdate.created_at.asc())
    ).all()

    author_ids = {upd.author_id for upd in updates if upd.author_id}
    authors_by_id: dict[str, User] = {}
    if author_ids:
        for usr in db.scalars(select(User).where(User.id.in_(author_ids))).all():
            authors_by_id[usr.id] = usr

    timeline_map: dict[str, TicketTimelineEntry] = {
        "open": TicketTimelineEntry(status="open", at=ticket.created_at, note="Ticket submitted.")
    }
    thread: list[TicketThreadEntry] = []
    serialized_updates: list[TicketUpdateEntry] = []

    for upd in updates:
        author_user = authors_by_id.get(upd.author_id) if upd.author_id else None
        author_name = author_user.name if author_user else "BioAssist Support"
        thread_role = "support" if (author_user and author_user.role == "ADMIN") else "distributor"

        serialized_updates.append(
            TicketUpdateEntry(
                id=upd.id,
                author=author_name,
                message=upd.message,
                new_status=upd.new_status,
                created_at=upd.created_at,
            )
        )

        if upd.new_status:
            timeline_map[upd.new_status] = TicketTimelineEntry(
                status=upd.new_status,
                at=upd.created_at,
                note=upd.message,
            )

        if not _is_system_note(upd.message, upd.new_status):
            thread.append(
                TicketThreadEntry(
                    id=upd.id,
                    author=author_name,
                    role=thread_role,
                    body=upd.message,
                    at=upd.created_at,
                )
            )

    if ticket.status == "resolved" and "resolved" not in timeline_map and ticket.resolved_at:
        timeline_map["resolved"] = TicketTimelineEntry(
            status="resolved",
            at=ticket.resolved_at,
            note="Ticket resolved.",
        )

    ordered_stages = [s for s in ("open", "in_progress", "resolved") if s in timeline_map]
    timeline = [timeline_map[s] for s in ordered_stages]

    return TicketOut(
        id=ticket.ticket_no,
        ticket_no=ticket.ticket_no,
        uuid=ticket.id,
        distributor_id=ticket.user_id,
        distributor_name=owner.name if owner else "Distributor",
        distributor_company=owner.company if owner else "—",
        subject=ticket.subject,
        description=ticket.description,
        product_id=ticket.product_id,
        product_name=product.name if product else "—",
        category=ticket.category,
        priority=ticket.priority,
        status=ticket.status,
        created_at=ticket.created_at,
        updated_at=ticket.updated_at or ticket.created_at,
        resolved_at=ticket.resolved_at,
        assigned_to=ticket.assigned_to,
        attachments=_serialize_attachments(ticket),
        timeline=timeline,
        thread=thread,
        updates=serialized_updates,
    )


def list_tickets(
    db: Session,
    *,
    owner_id: str | None = None,
    status_filter: str | None = None,
    priority_filter: str | None = None,
    category_filter: str | None = None,
    q: str | None = None,
) -> list[TicketOut]:
    """List tickets scoped optionally to owner_id with status, priority, category, and search filters."""
    stmt = select(Ticket).order_by(Ticket.created_at.desc())
    if owner_id is not None:
        stmt = stmt.where(Ticket.user_id == owner_id)
    if status_filter and status_filter.lower() != "all":
        stmt = stmt.where(Ticket.status == status_filter)
    if priority_filter and priority_filter.lower() != "all":
        stmt = stmt.where(Ticket.priority == priority_filter)
    if category_filter and category_filter.lower() != "all":
        stmt = stmt.where(Ticket.category == category_filter)
    if q and q.strip():
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                Ticket.ticket_no.ilike(pattern),
                Ticket.subject.ilike(pattern),
                Ticket.description.ilike(pattern),
            )
        )

    tickets = db.scalars(stmt).all()
    return [serialize_ticket(db, item) for item in tickets]


def get_ticket_or_404(
    db: Session,
    ticket_identifier: str,
    *,
    requester: User,
    admin_route: bool = False,
) -> Ticket:
    """Resolve ticket by UUID or ticket_no; distributors receive 404 on other users' tickets."""
    ticket = db.scalar(
        select(Ticket).where(
            or_(Ticket.id == ticket_identifier, Ticket.ticket_no == ticket_identifier)
        )
    )
    if not ticket:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ticket not found")
    if not admin_route and requester.role != "ADMIN" and ticket.user_id != requester.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ticket not found")
    return ticket


def create_ticket(
    db: Session,
    *,
    user: User,
    subject: str,
    description: str,
    priority: str,
    category: str,
    product_id: str | None,
    attachments: list[dict],
) -> Ticket:
    """Create a support ticket with retry-safe sequential TKT-XXXX numbering."""
    product = _resolve_product(db, product_id)
    now = utc_now()

    for _attempt in range(5):
        ticket_no = generate_next_ticket_no(db)
        ticket = Ticket(
            ticket_no=ticket_no,
            user_id=user.id,
            product_id=product.id if product else None,
            category=category.strip(),
            priority=priority,
            subject=subject.strip(),
            description=description.strip(),
            status="open",
            attachments=attachments,
            created_at=now,
            updated_at=now,
        )
        db.add(ticket)
        try:
            db.flush()
            db.add(
                TicketUpdate(
                    ticket_id=ticket.id,
                    author_id=user.id,
                    message="Ticket submitted",
                    new_status="open",
                    created_at=now,
                )
            )
            db.commit()
            db.refresh(ticket)
            return ticket
        except IntegrityError:
            db.rollback()

    raise HTTPException(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        detail="Could not allocate sequential ticket number.",
    )


def add_comment(
    db: Session,
    *,
    ticket: Ticket,
    author: User,
    body: str,
) -> TicketThreadEntry:
    """Append a comment from the ticket owner or an admin to the ticket conversation."""
    cleaned = body.strip()
    if not cleaned:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Comment body must not be empty.",
        )

    now = utc_now()
    upd = TicketUpdate(
        ticket_id=ticket.id,
        author_id=author.id,
        message=cleaned,
        new_status=None,
        created_at=now,
    )
    ticket.updated_at = now
    db.add(upd)
    db.add(ticket)
    db.commit()
    db.refresh(upd)
    return TicketThreadEntry(
        id=upd.id,
        author=author.name,
        role="support" if author.role == "ADMIN" else "distributor",
        body=upd.message,
        at=upd.created_at,
    )


def admin_update_ticket(
    db: Session,
    *,
    ticket: Ticket,
    admin: User,
    payload: TicketAdminUpdatePayload,
) -> TicketOut:
    """Validate and apply status transitions, assignee updates, priority changes, or replies."""
    now = utc_now()
    status_changed = False
    new_status: str | None = None

    if payload.status is not None and payload.status != ticket.status:
        allowed = ALLOWED_STATUS_TRANSITIONS.get(ticket.status, set())
        if payload.status not in allowed:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Invalid status transition from '{ticket.status}' to '{payload.status}'.",
            )
        ticket.status = payload.status
        new_status = payload.status
        status_changed = True
        if payload.status == "resolved":
            ticket.resolved_at = now
        elif payload.status == "in_progress":
            ticket.resolved_at = None

    assigned_note: str | None = None
    if payload.assigned_to is not None:
        cleaned_assignee = payload.assigned_to.strip() or None
        if cleaned_assignee != ticket.assigned_to:
            ticket.assigned_to = cleaned_assignee
            assigned_note = f"Assigned to {cleaned_assignee or 'Unassigned'}"

    if payload.priority is not None:
        ticket.priority = payload.priority

    reply_text = (payload.reply or "").strip()
    if reply_text:
        db.add(
            TicketUpdate(
                ticket_id=ticket.id,
                author_id=admin.id,
                message=reply_text,
                new_status=new_status,
                created_at=now,
            )
        )
    elif status_changed and new_status is not None:
        label = new_status.replace("_", " ")
        note = f"Status updated to {label}."
        if ticket.assigned_to and new_status == "in_progress":
            note = f"Assigned to {ticket.assigned_to}. Status updated to {label}."
        db.add(
            TicketUpdate(
                ticket_id=ticket.id,
                author_id=admin.id,
                message=note,
                new_status=new_status,
                created_at=now,
            )
        )
    elif assigned_note:
        db.add(
            TicketUpdate(
                ticket_id=ticket.id,
                author_id=admin.id,
                message=assigned_note,
                new_status=None,
                created_at=now,
            )
        )

    ticket.updated_at = now
    db.add(ticket)
    db.commit()
    db.refresh(ticket)
    return serialize_ticket(db, ticket)


def list_support_team(db: Session) -> list[str]:
    """Return support assignee names combining seeded admins and standard specialists."""
    admin_names = db.scalars(
        select(User.name).where(User.role == "ADMIN", User.is_active.is_(True)).order_by(User.name.asc())
    ).all()
    seen: set[str] = set()
    team: list[str] = []
    for name in [*DEFAULT_SUPPORT_TEAM, *admin_names]:
        if name and name not in seen:
            seen.add(name)
            team.append(name)
    return team

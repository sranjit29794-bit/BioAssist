from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import require_role
from app.models.user import User
from app.schemas.ticket import (
    TeamListResponse,
    TicketAdminUpdatePayload,
    TicketListResponse,
    TicketOut,
)
from app.services import ticket_service

router = APIRouter(
    prefix="/admin",
    tags=["admin-tickets"],
    dependencies=[Depends(require_role("ADMIN"))],
)


@router.get("/tickets", response_model=TicketListResponse)
def admin_list_tickets(
    status_filter: str | None = Query(default=None, alias="status"),
    priority: str | None = Query(default=None),
    category: str | None = Query(default=None),
    q: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> TicketListResponse:
    """List all support tickets across distributors with filter criteria (ADMIN only)."""
    items = ticket_service.list_tickets(
        db,
        owner_id=None,
        status_filter=status_filter,
        priority_filter=priority,
        category_filter=category,
        q=q,
    )
    return TicketListResponse(items=items, total=len(items))


@router.get("/tickets/{ticket_id}", response_model=TicketOut)
def admin_get_ticket(
    ticket_id: str,
    admin: User = Depends(require_role("ADMIN")),
    db: Session = Depends(get_db),
) -> TicketOut:
    """Fetch any ticket's full details (ADMIN only)."""
    ticket = ticket_service.get_ticket_or_404(db, ticket_id, requester=admin, admin_route=True)
    return ticket_service.serialize_ticket(db, ticket)


@router.put("/tickets/{ticket_id}", response_model=TicketOut)
@router.patch("/tickets/{ticket_id}", response_model=TicketOut)
def admin_update_ticket(
    ticket_id: str,
    payload: TicketAdminUpdatePayload,
    admin: User = Depends(require_role("ADMIN")),
    db: Session = Depends(get_db),
) -> TicketOut:
    """Update status, assignee, priority, or post reply on a ticket (ADMIN only)."""
    ticket = ticket_service.get_ticket_or_404(db, ticket_id, requester=admin, admin_route=True)
    return ticket_service.admin_update_ticket(db, ticket=ticket, admin=admin, payload=payload)


@router.get("/team", response_model=TeamListResponse)
def list_support_team(db: Session = Depends(get_db)) -> TeamListResponse:
    """Return support assignee names for ticket assignment dropdowns."""
    return TeamListResponse(items=ticket_service.list_support_team(db))

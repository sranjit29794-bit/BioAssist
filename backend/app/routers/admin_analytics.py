from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import require_role
from app.services import analytics_service

router = APIRouter(
    prefix="/admin",
    tags=["admin-analytics"],
    dependencies=[Depends(require_role("ADMIN"))],
)


@router.get("/overview")
def admin_overview(db: Session = Depends(get_db)) -> dict:
    """Return real operations overview metrics for the Admin dashboard."""
    return analytics_service.get_admin_overview(db)


@router.get("/analytics")
def admin_analytics(
    range_days: int = Query(default=14, alias="range"),
    db: Session = Depends(get_db),
) -> dict:
    """Return time-windowed analytics (7, 14, or 30 days) for Admin Insights."""
    return analytics_service.get_admin_analytics(db, range_days=range_days)

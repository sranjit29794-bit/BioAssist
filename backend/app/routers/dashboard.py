from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models.user import User
from app.services import analytics_service

router = APIRouter(prefix="/distributor", tags=["distributor-dashboard"])


@router.get("/overview")
def distributor_overview(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Return real KPI counts, recent tickets, and onboarding summary for the signed-in user."""
    return analytics_service.get_distributor_overview(db, current_user)

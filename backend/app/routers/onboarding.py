from fastapi import APIRouter, Body, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models.user import User
from app.schemas.onboarding import (
    OnboardingChecklistResponse,
    OnboardingCompleteRequest,
    OnboardingStepUpdateRequest,
)
from app.services import onboarding_service

router = APIRouter(prefix="/onboarding", tags=["onboarding"])


@router.get("", response_model=OnboardingChecklistResponse)
@router.get("/checklist", response_model=OnboardingChecklistResponse)
def get_onboarding_checklist(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OnboardingChecklistResponse:
    """Return ordered onboarding steps and completion percentage for the current user."""
    return onboarding_service.get_checklist(db, current_user)


@router.post("/steps/{step_id}/complete", response_model=OnboardingChecklistResponse)
def complete_onboarding_step(
    step_id: str,
    payload: OnboardingCompleteRequest | None = Body(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OnboardingChecklistResponse:
    """Mark an onboarding step completed or incomplete (idempotent)."""
    completed = True if payload is None else payload.completed
    target = "done" if completed else "not_started"
    return onboarding_service.update_step_status(db, current_user, step_id, target)


@router.put("/steps/{step_id}", response_model=OnboardingChecklistResponse)
def put_onboarding_step(
    step_id: str,
    payload: OnboardingStepUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OnboardingChecklistResponse:
    """Update an onboarding step status via explicit status or completed flag."""
    if payload.status is not None:
        target = payload.status
    elif payload.completed is not None:
        target = "done" if payload.completed else "not_started"
    else:
        target = "done"
    return onboarding_service.update_step_status(db, current_user, step_id, target)

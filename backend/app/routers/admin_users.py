from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import require_role
from app.models.onboarding import OnboardingStep, UserOnboarding
from app.models.ticket import Ticket
from app.models.user import User
from app.schemas.admin import (
    DistributorCreate,
    DistributorCreateResponse,
    DistributorListResponse,
    DistributorOut,
    DistributorUpdate,
    ResetPasswordResponse,
)
from app.security import generate_temporary_password, hash_password
from app.services import onboarding_service

router = APIRouter(
    prefix="/admin/distributors",
    tags=["admin-distributors"],
    dependencies=[Depends(require_role("ADMIN"))],
)


def _distributor_out(db: Session, user: User, total_steps: int) -> DistributorOut:
    onboarding_service.sync_onboarding(db, user.id)
    done_steps = db.scalar(
        select(func.count())
        .select_from(UserOnboarding)
        .where(UserOnboarding.user_id == user.id, UserOnboarding.status == "done")
    ) or 0
    onboarding_percent = round((done_steps / total_steps) * 100) if total_steps > 0 else 0
    open_tickets = db.scalar(
        select(func.count())
        .select_from(Ticket)
        .where(Ticket.user_id == user.id, Ticket.status != "resolved")
    ) or 0
    return DistributorOut(
        id=user.id,
        name=user.name,
        email=user.email,
        company=user.company,
        city=user.city,
        status="active" if user.is_active else "inactive",
        is_active=user.is_active,
        onboarding_percent=onboarding_percent,
        open_tickets=open_tickets,
        joined_at=user.created_at,
        must_change_password=user.must_change_password,
    )


def _get_distributor_or_404(db: Session, distributor_id: str) -> User:
    user = db.scalar(
        select(User).where(User.id == distributor_id, User.role == "DISTRIBUTOR")
    )
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Distributor not found")
    return user


@router.get("", response_model=DistributorListResponse)
def list_distributors(
    status_filter: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
) -> DistributorListResponse:
    """List distributor accounts with onboarding completion percentage and open ticket count."""
    stmt = select(User).where(User.role == "DISTRIBUTOR").order_by(User.created_at.desc())
    if status_filter == "active":
        stmt = stmt.where(User.is_active.is_(True))
    elif status_filter == "inactive":
        stmt = stmt.where(User.is_active.is_(False))

    users = db.scalars(stmt).all()
    total_steps = db.scalar(select(func.count()).select_from(OnboardingStep)) or 0
    return DistributorListResponse(
        items=[_distributor_out(db, user, total_steps) for user in users]
    )


@router.post("", response_model=DistributorCreateResponse, status_code=status.HTTP_201_CREATED)
def create_distributor(
    payload: DistributorCreate,
    db: Session = Depends(get_db),
) -> DistributorCreateResponse:
    """Create a distributor with a one-time random 12-character temporary password."""
    email = payload.email.strip().lower()
    existing = db.scalar(select(User).where(func.lower(User.email) == email))
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")

    temporary_password = generate_temporary_password(12)
    placeholder_name = (email.split("@", 1)[0] or email)[:120]
    user = User(
        name=placeholder_name,
        email=email,
        password_hash=hash_password(temporary_password),
        role="DISTRIBUTOR",
        company="",
        city=None,
        is_active=True,
        must_change_password=True,
    )
    db.add(user)
    db.flush()

    steps = db.scalars(select(OnboardingStep)).all()
    for step in steps:
        db.add(UserOnboarding(user_id=user.id, step_id=step.id, status="not_started"))

    db.commit()
    db.refresh(user)

    return DistributorCreateResponse(
        distributor=_distributor_out(db, user, len(steps)),
        temporary_password=temporary_password,
    )


def _apply_distributor_update(
    distributor_id: str,
    payload: DistributorUpdate,
    db: Session,
) -> DistributorOut:
    user = _get_distributor_or_404(db, distributor_id)
    if payload.name is not None:
        user.name = payload.name.strip()
    if payload.company is not None:
        user.company = payload.company.strip()
    if payload.is_active is not None:
        user.is_active = payload.is_active
    elif payload.status is not None:
        user.is_active = payload.status == "active"

    db.commit()
    db.refresh(user)
    total_steps = db.scalar(select(func.count()).select_from(OnboardingStep)) or 0
    return _distributor_out(db, user, total_steps)


@router.put("/{distributor_id}", response_model=DistributorOut)
def update_distributor_put(
    distributor_id: str,
    payload: DistributorUpdate,
    db: Session = Depends(get_db),
) -> DistributorOut:
    """Update distributor name, company, or active state."""
    return _apply_distributor_update(distributor_id, payload, db)


@router.patch("/{distributor_id}", response_model=DistributorOut)
def update_distributor_patch(
    distributor_id: str,
    payload: DistributorUpdate,
    db: Session = Depends(get_db),
) -> DistributorOut:
    """Partial update alias supporting existing frontend PATCH calls."""
    return _apply_distributor_update(distributor_id, payload, db)


@router.post("/{distributor_id}/reset-password", response_model=ResetPasswordResponse)
def reset_distributor_password(
    distributor_id: str,
    db: Session = Depends(get_db),
) -> ResetPasswordResponse:
    """Issue a new one-time 12-character temporary password and force password change."""
    user = _get_distributor_or_404(db, distributor_id)
    temporary_password = generate_temporary_password(12)
    user.password_hash = hash_password(temporary_password)
    user.must_change_password = True
    user.failed_logins = 0
    user.locked_until = None
    db.commit()
    return ResetPasswordResponse(temporary_password=temporary_password)

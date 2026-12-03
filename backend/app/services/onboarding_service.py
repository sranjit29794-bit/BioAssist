from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.onboarding import OnboardingStep, UserOnboarding
from app.models.user import User, utc_now
from app.schemas.onboarding import (
    OnboardingChecklistResponse,
    OnboardingDocItem,
    OnboardingStepOut,
)


def _ensure_user_rows(db: Session, user_id: str, steps: list[OnboardingStep]) -> dict[str, UserOnboarding]:
    """Lazily create UserOnboarding tracking rows for any missing onboarding steps."""
    existing = db.scalars(
        select(UserOnboarding).where(UserOnboarding.user_id == user_id)
    ).all()
    by_step_id = {row.step_id: row for row in existing}
    created = False
    for step in steps:
        if step.id not in by_step_id:
            row = UserOnboarding(user_id=user_id, step_id=step.id, status="not_started")
            db.add(row)
            by_step_id[step.id] = row
            created = True
    if created:
        db.commit()
    return by_step_id


def _normalize_docs(raw_docs: list | None, step_done: bool) -> list[OnboardingDocItem]:
    items: list[OnboardingDocItem] = []
    for doc in raw_docs or []:
        if isinstance(doc, dict):
            label = str(doc.get("label") or doc.get("title") or "").strip()
            done = bool(doc.get("done")) or step_done
        else:
            label = str(doc).strip()
            done = step_done
        if label:
            items.append(OnboardingDocItem(label=label, done=done))
    return items


def get_checklist(db: Session, user: User) -> OnboardingChecklistResponse:
    """Build ordered onboarding checklist and percent completion for a user."""
    steps = db.scalars(select(OnboardingStep).order_by(OnboardingStep.order.asc())).all()
    if not steps:
        return OnboardingChecklistResponse(
            steps=[], percent_complete=0, progress_percent=0, next_step=None
        )

    rows = _ensure_user_rows(db, user.id, steps)
    done_count = sum(1 for step in steps if rows[step.id].status == "done")
    percent = round((done_count / len(steps)) * 100)

    first_pending_marked = False
    next_step_obj: OnboardingStepOut | None = None
    step_items: list[OnboardingStepOut] = []

    for step in steps:
        row = rows[step.id]
        if row.status == "done":
            effective_status = "done"
        elif not first_pending_marked:
            effective_status = "in_progress"
            first_pending_marked = True
        else:
            effective_status = "not_started"

        step_out = OnboardingStepOut(
            id=step.id,
            order=step.order,
            label=step.title,
            title=step.title,
            description=step.description,
            status=effective_status,
            required_docs=_normalize_docs(step.required_docs, effective_status == "done"),
        )
        if effective_status == "in_progress" and next_step_obj is None:
            next_step_obj = step_out
        step_items.append(step_out)

    return OnboardingChecklistResponse(
        steps=step_items,
        percent_complete=percent,
        progress_percent=percent,
        next_step=next_step_obj,
    )


def update_step_status(
    db: Session,
    user: User,
    step_id: str,
    target_status: str,
) -> OnboardingChecklistResponse:
    """Update a step status for a user idempotently (out-of-order permitted)."""
    step = db.get(OnboardingStep, step_id)
    if not step:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Onboarding step not found")

    steps = db.scalars(select(OnboardingStep).order_by(OnboardingStep.order.asc())).all()
    rows = _ensure_user_rows(db, user.id, steps)
    row = rows[step.id]

    if target_status == "done":
        if row.status != "done":
            row.status = "done"
            row.completed_at = utc_now()
    elif target_status == "in_progress":
        row.status = "in_progress"
        row.completed_at = None
    else:
        row.status = "not_started"
        row.completed_at = None

    db.add(row)
    db.commit()
    return get_checklist(db, user)

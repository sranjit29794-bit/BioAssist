from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.onboarding import OnboardingStep, UserOnboarding
from app.models.user import User, utc_now
from app.models.validation import ValidationDocument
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
        db.flush()
    return by_step_id


def _latest_docs_by_type(db: Session, user_id: str) -> dict[str, ValidationDocument]:
    """Return the user's most recent ValidationDocument per doc_type."""
    docs = db.scalars(
        select(ValidationDocument)
        .where(ValidationDocument.user_id == user_id)
        .order_by(ValidationDocument.created_at.desc())
    ).all()
    latest: dict[str, ValidationDocument] = {}
    for doc in docs:
        if doc.doc_type not in latest:
            latest[doc.doc_type] = doc
    return latest


def _is_approval_step(step: OnboardingStep) -> bool:
    return step.title.strip().lower() == "approval"


def _doc_types_for_step(step: OnboardingStep) -> list[str]:
    types: list[str] = []
    for entry in step.required_docs or []:
        if isinstance(entry, dict):
            name = str(entry.get("doc_type") or entry.get("label") or "").strip()
        else:
            name = str(entry).strip()
        if name:
            types.append(name)
    return types


def sync_onboarding(db: Session, user_id: str) -> dict[str, ValidationDocument]:
    """Synchronize user_onboarding statuses from latest verified compliance uploads and Approval rules."""
    steps = db.scalars(select(OnboardingStep).order_by(OnboardingStep.order.asc())).all()
    if not steps:
        return {}

    rows = _ensure_user_rows(db, user_id, steps)
    latest_by_type = _latest_docs_by_type(db, user_id)
    changed = False

    # 1. Sync document-backed steps strictly from latest uploaded documents per doc type
    for step in steps:
        req_types = _doc_types_for_step(step)
        if not req_types:
            continue
        row = rows[step.id]
        all_verified = all(
            (doc := latest_by_type.get(req_type)) is not None and doc.status == "complete"
            for req_type in req_types
        )
        if all_verified:
            if row.status != "done":
                row.status = "done"
                row.completed_at = utc_now()
                changed = True
        else:
            if row.status == "done":
                row.status = "not_started"
                row.completed_at = None
                changed = True

    # 2. Sync Approval step automatically from all non-Approval steps
    for step in steps:
        if not _is_approval_step(step):
            continue
        row = rows[step.id]
        others_done = all(rows[other.id].status == "done" for other in steps if other.id != step.id)
        if others_done:
            if row.status != "done":
                row.status = "done"
                row.completed_at = utc_now()
                changed = True
        else:
            if row.status == "done":
                row.status = "not_started"
                row.completed_at = None
                changed = True

    if changed:
        db.commit()
    else:
        # Flush lazy rows if created
        db.commit()
    return latest_by_type


def _normalize_docs(
    step: OnboardingStep,
    latest_by_type: dict[str, ValidationDocument],
) -> list[OnboardingDocItem]:
    items: list[OnboardingDocItem] = []
    for req_type in _doc_types_for_step(step):
        doc = latest_by_type.get(req_type)
        if doc is None:
            state = "missing"
            done = False
            last_id = None
        elif doc.status == "complete":
            state = "verified"
            done = True
            last_id = doc.id
        else:
            state = "rejected"
            done = False
            last_id = doc.id
        items.append(
            OnboardingDocItem(
                label=req_type,
                done=done,
                doc_type=req_type,
                state=state,  # type: ignore[arg-type]
                last_upload_id=last_id,
            )
        )
    return items


def get_checklist(db: Session, user: User) -> OnboardingChecklistResponse:
    """Sync and build the ordered onboarding checklist and percent completion for `user`."""
    steps = db.scalars(select(OnboardingStep).order_by(OnboardingStep.order.asc())).all()
    if not steps:
        return OnboardingChecklistResponse(
            steps=[], percent_complete=0, progress_percent=0, next_step=None
        )

    latest_by_type = sync_onboarding(db, user.id)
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

        req_items = _normalize_docs(step, latest_by_type)
        auto_completes = bool(req_items) or _is_approval_step(step)
        step_out = OnboardingStepOut(
            id=step.id,
            order=step.order,
            label=step.title,
            title=step.title,
            description=step.description,
            status=effective_status,
            required_docs=req_items,
            auto_completes=auto_completes,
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
    """Update a manual onboarding step (Training); doc-backed and Approval steps return 409."""
    step = db.get(OnboardingStep, step_id)
    if not step:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Onboarding step not found")

    if _doc_types_for_step(step):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This step completes automatically when your documents are verified",
        )
    if _is_approval_step(step):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Approval completes automatically when all other steps are done",
        )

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

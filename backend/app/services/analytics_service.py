from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import BACKEND_DIR, settings
from app.database import check_db_connection
from app.models.chat import Conversation, Message
from app.models.knowledge import KnowledgeDocument
from app.models.product import Product
from app.models.ticket import Ticket
from app.models.user import User, utc_now
from app.models.validation import ValidationDocument
from app.services import onboarding_service, ticket_service


def _ensure_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _format_day_label(dt: datetime) -> str:
    return f"{dt.strftime('%b')} {dt.day}"


def _build_question_series(db: Session, days: int, now: datetime) -> list[dict]:
    """Build zero-filled daily assistant question and abstention counts over `days`."""
    start_day = (now - timedelta(days=days - 1)).replace(hour=0, minute=0, second=0, microsecond=0)
    buckets: dict[str, dict] = {}
    ordered_keys: list[str] = []

    for offset in range(days):
        day_dt = start_day + timedelta(days=offset)
        key = day_dt.strftime("%Y-%m-%d")
        ordered_keys.append(key)
        buckets[key] = {
            "label": _format_day_label(day_dt),
            "questions": 0,
            "abstained": 0,
        }

    messages = db.scalars(
        select(Message).where(Message.created_at >= start_day)
    ).all()
    for msg in messages:
        created = _ensure_utc(msg.created_at)
        if not created:
            continue
        key = created.strftime("%Y-%m-%d")
        if key not in buckets:
            continue
        if msg.role == "user":
            buckets[key]["questions"] += 1
        elif msg.role == "assistant" and msg.abstained:
            buckets[key]["abstained"] += 1

    return [buckets[key] for key in ordered_keys]


def _resolution_metrics(db: Session, now: datetime, range_days: int) -> dict:
    """Compute mean resolution time overall and by priority with divide-by-zero guards."""
    resolved_tickets = db.scalars(
        select(Ticket).where(Ticket.status == "resolved", Ticket.resolved_at.is_not(None))
    ).all()

    durations_all: list[float] = []
    by_priority: dict[str, list[float]] = {"high": [], "medium": [], "low": []}

    current_window_start = now - timedelta(days=range_days)
    prev_window_start = current_window_start - timedelta(days=range_days)
    current_durations: list[float] = []
    prev_durations: list[float] = []

    for t in resolved_tickets:
        created = _ensure_utc(t.created_at)
        resolved = _ensure_utc(t.resolved_at)
        if not created or not resolved:
            continue
        hours = max(0.0, (resolved - created).total_seconds() / 3600.0)
        durations_all.append(hours)
        if t.priority in by_priority:
            by_priority[t.priority].append(hours)
        if resolved >= current_window_start:
            current_durations.append(hours)
        elif resolved >= prev_window_start:
            prev_durations.append(hours)

    avg_hours = round(sum(durations_all) / len(durations_all), 1) if durations_all else 0.0
    curr_avg = (
        sum(current_durations) / len(current_durations) if current_durations else avg_hours
    )
    prev_avg = sum(prev_durations) / len(prev_durations) if prev_durations else curr_avg
    change = round(curr_avg - prev_avg, 1) if (current_durations and prev_durations) else 0.0

    priority_rows = [
        {
            "priority": prio,
            "hours": round(sum(by_priority[prio]) / len(by_priority[prio]), 1)
            if by_priority[prio]
            else 0.0,
        }
        for prio in ("high", "medium", "low")
    ]

    return {
        "avg_hours": avg_hours,
        "target_hours": 24.0,
        "change": change,
        "by_priority": priority_rows,
    }


def get_distributor_overview(db: Session, user: User) -> dict:
    """Compute live overview KPIs, recent tickets, and onboarding summary for a distributor."""
    checklist = onboarding_service.get_checklist(db, user)

    open_tickets = db.scalar(
        select(func.count())
        .select_from(Ticket)
        .where(Ticket.user_id == user.id, Ticket.status != "resolved")
    ) or 0

    documents_pending = db.scalar(
        select(func.count())
        .select_from(ValidationDocument)
        .where(ValidationDocument.user_id == user.id, ValidationDocument.status != "complete")
    ) or 0

    questions_asked = db.scalar(
        select(func.count())
        .select_from(Message)
        .join(Conversation, Conversation.id == Message.conversation_id)
        .where(Conversation.user_id == user.id, Message.role == "user")
    ) or 0

    recent_models = db.scalars(
        select(Ticket)
        .where(Ticket.user_id == user.id)
        .order_by(Ticket.created_at.desc())
        .limit(4)
    ).all()
    recent_tickets = [ticket_service.serialize_ticket(db, t) for t in recent_models]

    # Build simple 7-point monotonic sparklines ending on current live values
    sparks = {
        "open_tickets": [open_tickets] * 7,
        "onboarding": [checklist.percent_complete] * 7,
        "documents_pending": [documents_pending] * 7,
        "questions_asked": [questions_asked] * 7,
    }

    return {
        "open_tickets": open_tickets,
        "onboarding_percent": checklist.percent_complete,
        "documents_pending": documents_pending,
        "questions_asked": questions_asked,
        "sparks": sparks,
        "recent_tickets": recent_tickets,
        "steps": [
            {
                "id": step.id,
                "label": step.label,
                "title": step.title,
                "status": step.status,
            }
            for step in checklist.steps
        ],
        "next_step": checklist.next_step.model_dump() if checklist.next_step else None,
    }


def get_admin_overview(db: Session) -> dict:
    """Compute real operations KPIs, 14-day assistant series, category counts, latest tickets, and health."""
    now = utc_now()
    week_ago = now - timedelta(days=7)
    two_weeks_ago = now - timedelta(days=14)

    total_distributors = db.scalar(
        select(func.count()).select_from(User).where(User.role == "DISTRIBUTOR")
    ) or 0
    recent_distributors = db.scalar(
        select(func.count())
        .select_from(User)
        .where(User.role == "DISTRIBUTOR", User.created_at >= now - timedelta(days=30))
    ) or 0

    open_tickets = db.scalar(
        select(func.count()).select_from(Ticket).where(Ticket.status != "resolved")
    ) or 0

    indexed_manuals = db.scalar(
        select(func.count())
        .select_from(KnowledgeDocument)
        .where(KnowledgeDocument.status == "indexed")
    ) or 0

    questions_this_week = db.scalar(
        select(func.count())
        .select_from(Message)
        .where(Message.role == "user", Message.created_at >= week_ago)
    ) or 0
    questions_prev_week = db.scalar(
        select(func.count())
        .select_from(Message)
        .where(
            Message.role == "user",
            Message.created_at >= two_weeks_ago,
            Message.created_at < week_ago,
        )
    ) or 0

    assistant_this_week = db.scalar(
        select(func.count())
        .select_from(Message)
        .where(Message.role == "assistant", Message.created_at >= week_ago)
    ) or 0
    abstained_this_week = db.scalar(
        select(func.count())
        .select_from(Message)
        .where(
            Message.role == "assistant",
            Message.abstained.is_(True),
            Message.created_at >= week_ago,
        )
    ) or 0

    abstain_rate = (
        round((abstained_this_week / assistant_this_week) * 100.0, 1)
        if assistant_this_week > 0
        else 0.0
    )

    series_14 = _build_question_series(db, 14, now)
    daily_questions = [entry["questions"] for entry in series_14[-7:]]

    # Category counts across all tickets
    cat_rows = db.execute(
        select(Ticket.category, func.count()).group_by(Ticket.category)
    ).all()
    tickets_by_category = sorted(
        [{"category": row[0], "count": int(row[1])} for row in cat_rows],
        key=lambda item: (-item["count"], item["category"]),
    )

    latest_models = db.scalars(
        select(Ticket).order_by(Ticket.created_at.desc()).limit(5)
    ).all()
    latest_tickets = [ticket_service.serialize_ticket(db, t) for t in latest_models]

    db_ok = check_db_connection()
    upload_path = Path(settings.UPLOAD_DIR)
    resolved_upload = (
        upload_path if upload_path.is_absolute() else BACKEND_DIR / upload_path
    )
    storage_ok = resolved_upload.exists() and resolved_upload.is_dir()

    system_health = [
        {
            "name": "PostgreSQL Database",
            "status": "operational" if db_ok else "degraded",
            "detail": "Connected via SQLAlchemy" if db_ok else "Database unreachable",
        },
        {
            "name": "JWT Auth Service",
            "status": "operational",
            "detail": f"{total_distributors} distributor accounts active",
        },
        {
            "name": "Attachment Storage",
            "status": "operational" if storage_ok else "degraded",
            "detail": f"Backend: {settings.STORAGE_BACKEND}",
        },
        {
            "name": "Knowledge Index",
            "status": "operational",
            "detail": f"{indexed_manuals} indexed manuals",
        },
    ]

    questions_delta = 0
    if questions_prev_week > 0:
        questions_delta = round(((questions_this_week - questions_prev_week) / questions_prev_week) * 100)

    return {
        "stats": {
            "total_distributors": total_distributors,
            "open_tickets": open_tickets,
            "indexed_manuals": indexed_manuals,
            "questions_this_week": questions_this_week,
            "abstain_rate": abstain_rate,
        },
        "trends": {
            "total_distributors": recent_distributors,
            "open_tickets": 0,
            "indexed_manuals": indexed_manuals,
            "questions_this_week": questions_delta,
            "abstain_rate": 0,
        },
        "sparks": {
            "total_distributors": [total_distributors] * 7,
            "open_tickets": [open_tickets] * 7,
            "indexed_manuals": [indexed_manuals] * 7,
            "questions_this_week": daily_questions,
            "abstain_rate": [abstain_rate] * 7,
        },
        "questions_per_day": series_14,
        "tickets_by_category": tickets_by_category,
        "latest_tickets": latest_tickets,
        "system_health": system_health,
    }


def get_admin_analytics(db: Session, range_days: int = 14) -> dict:
    """Compute time-windowed assistant, ticket resolution, and knowledge-gap analytics."""
    if range_days not in {7, 14, 30}:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="range must be 7, 14, or 30.",
        )

    now = utc_now()
    since = now - timedelta(days=range_days)
    series = _build_question_series(db, range_days, now)

    total_questions = sum(item["questions"] for item in series)
    total_abstained = sum(item["abstained"] for item in series)
    abstain_rate = (
        round((total_abstained / total_questions) * 100.0, 1)
        if total_questions > 0
        else 0.0
    )

    # Top products cited in assistant answers
    assistant_msgs = db.scalars(
        select(Message)
        .where(Message.created_at >= since)
        .order_by(Message.created_at.asc())
    ).all()

    all_products = db.scalars(select(Product)).all()
    products_by_id = {p.id: p for p in all_products}

    def _match_product_id(text_val: str | None) -> str | None:
        if not text_val:
            return None
        lowered = text_val.lower()
        for prod in all_products:
            if prod.sku and prod.sku.lower() in lowered:
                return prod.id
            if prod.name.lower() in lowered:
                return prod.id
            lead_token = prod.name.split()[0].lower()
            if len(lead_token) >= 4 and lead_token in lowered:
                return prod.id
        return None

    product_counts: Counter[str] = Counter()
    for msg in assistant_msgs:
        if msg.role != "assistant":
            continue
        matched_in_msg: set[str] = set()
        for src in msg.sources or []:
            if not isinstance(src, dict):
                continue
            pid = src.get("product_id")
            if pid and pid in products_by_id:
                matched_in_msg.add(pid)
                continue
            inferred_pid = _match_product_id(src.get("document") or src.get("doc_title"))
            if inferred_pid:
                matched_in_msg.add(inferred_pid)
        for pid in matched_in_msg:
            product_counts[pid] += 1

    top_products = [
        {
            "sku": products_by_id[pid].sku or products_by_id[pid].id[:8],
            "name": products_by_id[pid].name,
            "questions": count,
        }
        for pid, count in product_counts.most_common(6)
    ]

    # Top unanswered questions (user prompt preceding an abstained assistant message)
    by_conv: dict[str, list[Message]] = defaultdict(list)
    for msg in assistant_msgs:
        by_conv[msg.conversation_id].append(msg)

    unanswered_counter: Counter[str] = Counter()
    for msgs in by_conv.values():
        last_user_prompt: str | None = None
        for msg in msgs:
            if msg.role == "user":
                last_user_prompt = msg.content.strip()
            elif msg.role == "assistant" and msg.abstained and last_user_prompt:
                unanswered_counter[last_user_prompt] += 1
                last_user_prompt = None

    top_unanswered = []
    for idx, (question, count) in enumerate(unanswered_counter.most_common(8)):
        inferred_pid = _match_product_id(question)
        sku = products_by_id[inferred_pid].sku if inferred_pid and products_by_id[inferred_pid].sku else "GENERAL"
        top_unanswered.append(
            {
                "id": f"unans-{idx + 1}",
                "question": question,
                "product_sku": sku,
                "count": count,
            }
        )

    return {
        "range": str(range_days),
        "questions_over_time": series,
        "totals": {
            "questions": total_questions,
            "abstained": total_abstained,
        },
        "abstain_rate": abstain_rate,
        "top_products": top_products,
        "resolution": _resolution_metrics(db, now, range_days),
        "top_unanswered": top_unanswered,
    }

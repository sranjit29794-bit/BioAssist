from collections import defaultdict, deque
import inspect
import re
import threading
import time

from fastapi import HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.ai import llm, retriever
from app.config import settings
from app.database import use_rag_db
from app.models.chat import Conversation, Message
from app.models.product import Product
from app.models.user import User, utc_now
from app.schemas.chat import (
    ChatMessageOut,
    ChatQueryResponse,
    ChatSourceOut,
    ConversationDetailResponse,
    ConversationSummaryOut,
)

ABSTAIN_MESSAGE = (
    "I couldn't find sufficient information in the current approved documentation for this product. "
    "Rather than guess, I can pass this to the Biorad Medisys support team."
)
MAX_QUESTION_CHARS = 1000
MAX_SNIPPET_CHARS = 240
MAX_QUERIES_PER_MINUTE = 20
RATE_WINDOW_SECONDS = 60.0

_rate_lock = threading.Lock()
_rate_buckets: dict[str, deque[float]] = defaultdict(deque)
_MODEL_TOKEN_RE = re.compile(r"\b[A-Za-z0-9]+-[A-Za-z0-9-]+\b")


def reset_rate_limiter() -> None:
    """Clear per-user rate limit buckets (intended for isolated test runs)."""
    with _rate_lock:
        _rate_buckets.clear()


def enforce_rate_limit(user_id: str) -> None:
    """Enforce a rolling 60-second ceiling of 20 chat queries per authenticated user."""
    now = time.monotonic()
    with _rate_lock:
        bucket = _rate_buckets[user_id]
        while bucket and (now - bucket[0]) >= RATE_WINDOW_SECONDS:
            bucket.popleft()
        if len(bucket) >= MAX_QUERIES_PER_MINUTE:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Rate limit exceeded. Maximum 20 chat queries per minute.",
            )
        bucket.append(now)


def _normalize_sources(raw_sources: list[dict] | None) -> list[ChatSourceOut]:
    seen: set[tuple[str, int]] = set()
    normalized: list[ChatSourceOut] = []
    for src in raw_sources or []:
        if not isinstance(src, dict):
            continue
        doc = str(src.get("document") or src.get("doc_title") or "Approved manual").strip()
        page = int(src.get("page") or 1)
        key = (doc, page)
        if key in seen:
            continue
        seen.add(key)
        snippet_raw = str(src.get("snippet") or src.get("text") or "").strip()
        snippet = snippet_raw[:MAX_SNIPPET_CHARS]
        normalized.append(
            ChatSourceOut(
                id=str(src.get("id") or f"src_{len(normalized) + 1}"),
                doc_id=src.get("doc_id"),
                document=doc,
                doc_title=str(src.get("doc_title") or doc),
                version=str(src.get("version") or "v1.0"),
                doc_type=str(src.get("doc_type") or "Approved manual"),
                page=page,
                section_heading=src.get("section_heading"),
                product_id=src.get("product_id"),
                product_name=src.get("product_name"),
                snippet=snippet,
            )
        )
    return normalized


def _build_sources_from_chunks(chunks: list[dict]) -> list[dict]:
    seen: set[tuple[str, int]] = set()
    sources: list[dict] = []
    for chunk in chunks:
        doc = str(chunk.get("document") or "Approved manual").strip()
        page = int(chunk.get("page") or 1)
        key = (doc, page)
        if key in seen:
            continue
        seen.add(key)
        text = str(chunk.get("text") or "").strip()
        snippet = text[:MAX_SNIPPET_CHARS]
        sources.append(
            {
                "id": f"src_{len(sources) + 1}",
                "doc_id": str(chunk.get("doc_id") or "") or None,
                "document": doc,
                "doc_title": doc,
                "version": str(chunk.get("document_version") or "v1.0"),
                "doc_type": str(chunk.get("document_type") or "Approved manual"),
                "page": page,
                "section_heading": chunk.get("section_heading") or None,
                "product_id": str(chunk.get("product_id") or "") or None,
                "product_name": str(chunk.get("product_name") or "") or None,
                "snippet": snippet,
            }
        )
    return sources


def _serialize_messages(conversation_id: str, rows: list[Message]) -> list[ChatMessageOut]:
    out: list[ChatMessageOut] = []
    last_user_text: str | None = None
    for msg in rows:
        if msg.role == "user":
            last_user_text = msg.content
        out.append(
            ChatMessageOut(
                id=msg.id,
                conversation_id=conversation_id,
                role=msg.role,  # type: ignore[arg-type]
                content=msg.content,
                sources=_normalize_sources(msg.sources),
                abstained=bool(msg.abstained),
                suggest_ticket=bool(msg.abstained),
                question=last_user_text if (msg.role == "assistant" and msg.abstained) else None,
                created_at=msg.created_at,
            )
        )
    return out


def _detect_products_in_text(db: Session, text: str) -> list[Product]:
    """Identify active catalog products explicitly referenced by name, SKU, model, or brand token."""
    lowered = f" {(text or '').lower()} "
    if not lowered.strip():
        return []

    active_products = db.scalars(select(Product).where(Product.status == "active")).all()
    matches: list[Product] = []
    for prod in active_products:
        candidates: list[str] = []
        if prod.name:
            candidates.append(prod.name.lower())
            first_word = re.sub(r"[^a-z0-9]+", "", prod.name.split()[0].lower())
            if len(first_word) >= 5 and first_word not in {"biorad", "system", "analyzer"}:
                candidates.append(first_word)
            for tok in _MODEL_TOKEN_RE.findall(prod.name):
                candidates.append(tok.lower())
        if prod.sku:
            candidates.append(prod.sku.lower())
        if prod.model_number:
            candidates.append(prod.model_number.lower())

        matched = False
        for term in candidates:
            if not term or len(term) < 3:
                continue
            if re.search(rf"(?<![a-z0-9]){re.escape(term)}(?![a-z0-9])", lowered):
                matched = True
                break
        if matched:
            matches.append(prod)
    return matches


def create_conversation(db: Session, user: User, title: str = "New chat") -> ConversationSummaryOut:
    """Create a new empty conversation owned by the current user."""
    cleaned = (title or "").strip()[:255] or "New chat"
    conv = Conversation(user_id=user.id, title=cleaned, created_at=utc_now())
    db.add(conv)
    db.commit()
    db.refresh(conv)
    return ConversationSummaryOut(
        id=conv.id,
        title=conv.title,
        preview="",
        updated_at=conv.created_at,
        created_at=conv.created_at,
        message_count=0,
    )


def list_conversations(db: Session, user: User) -> list[ConversationSummaryOut]:
    """List conversations belonging strictly to `user`, ordered newest activity first."""
    convs = db.scalars(
        select(Conversation)
        .where(Conversation.user_id == user.id)
        .order_by(Conversation.created_at.desc())
    ).all()
    if not convs:
        return []

    conv_ids = [c.id for c in convs]
    all_msgs = db.scalars(
        select(Message)
        .where(Message.conversation_id.in_(conv_ids))
        .order_by(Message.created_at.asc())
    ).all()

    by_conv: dict[str, list[Message]] = defaultdict(list)
    for msg in all_msgs:
        by_conv[msg.conversation_id].append(msg)

    summaries: list[ConversationSummaryOut] = []
    for conv in convs:
        msgs = by_conv.get(conv.id, [])
        last_msg = msgs[-1] if msgs else None
        preview = (last_msg.content[:64] if last_msg else "")
        updated_at = last_msg.created_at if last_msg else conv.created_at
        summaries.append(
            ConversationSummaryOut(
                id=conv.id,
                title=conv.title,
                preview=preview,
                updated_at=updated_at,
                created_at=conv.created_at,
                message_count=len(msgs),
            )
        )

    summaries.sort(key=lambda item: item.updated_at, reverse=True)
    return summaries


def get_conversation_or_404(db: Session, user: User, conversation_id: str) -> Conversation:
    """Fetch a conversation if owned by `user`, returning 404 otherwise."""
    conv = db.scalar(
        select(Conversation).where(
            Conversation.id == conversation_id,
            Conversation.user_id == user.id,
        )
    )
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")
    return conv


def get_conversation_detail(
    db: Session,
    user: User,
    conversation_id: str,
) -> ConversationDetailResponse:
    """Return conversation metadata and chronologically ordered messages for the owner."""
    conv = get_conversation_or_404(db, user, conversation_id)
    rows = db.scalars(
        select(Message)
        .where(Message.conversation_id == conv.id)
        .order_by(Message.created_at.asc())
    ).all()
    items = _serialize_messages(conv.id, rows)
    updated_at = items[-1].created_at if items else conv.created_at
    return ConversationDetailResponse(
        id=conv.id,
        title=conv.title,
        created_at=conv.created_at,
        updated_at=updated_at,
        message_count=len(items),
        items=items,
        messages=items,
    )


def _call_retrieve(query: str, *, k: int, product_id: str | None = None, product: str | None = None):
    sig = inspect.signature(retriever.retrieve)
    params = sig.parameters
    has_kwargs = any(p.kind == inspect.Parameter.VAR_KEYWORD for p in params.values())
    call_kwargs = {}
    if has_kwargs or "k" in params:
        call_kwargs["k"] = k
    if product_id is not None and (has_kwargs or "product_id" in params):
        call_kwargs["product_id"] = product_id
    if product is not None and (has_kwargs or "product" in params):
        call_kwargs["product"] = product
    if has_kwargs or "active_only" in params:
        call_kwargs["active_only"] = True
    return retriever.retrieve(query, **call_kwargs)


def _call_generate_answer(question: str, chunks: list[dict], history: list[dict], product_name: str | None):
    sig = inspect.signature(llm.generate_answer)
    params = sig.parameters
    has_kwargs = any(p.kind == inspect.Parameter.VAR_KEYWORD for p in params.values())
    if has_kwargs or "product_name" in params:
        return llm.generate_answer(question, chunks, history, product_name=product_name)
    return llm.generate_answer(question, chunks, history)


def ask_question(
    db: Session,
    user: User,
    raw_question: str,
    conversation_id: str | None = None,
    product_id: str | None = None,
) -> ChatQueryResponse:
    """Run product-aware retrieval -> threshold abstain check -> Gemini -> atomic DB save."""
    question = (raw_question or "").strip()
    if not question or len(question) > MAX_QUESTION_CHARS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Question must be between 1 and {MAX_QUESTION_CHARS} characters.",
        )

    scoped_product: Product | None = None
    clean_prod_id = (product_id or "").strip()
    if clean_prod_id:
        scoped_product = db.scalar(
            select(Product).where(or_(Product.id == clean_prod_id, Product.sku == clean_prod_id))
        )
        if not scoped_product or (user.role != "ADMIN" and scoped_product.status != "active"):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    if conversation_id:
        conv = get_conversation_or_404(db, user, conversation_id)
    else:
        conv = Conversation(user_id=user.id, title=question[:60], created_at=utc_now())
        db.add(conv)
        db.flush()

    recent_rows = db.scalars(
        select(Message)
        .where(Message.conversation_id == conv.id)
        .order_by(Message.created_at.desc())
        .limit(6)
    ).all()
    recent_rows.reverse()
    history = [{"role": row.role, "content": row.content} for row in recent_rows]

    # Combine short follow-up turns with recent user prompt for retrieval
    retrieval_query = question
    if len(question.split()) <= 4:
        prev_user = next((row.content for row in reversed(recent_rows) if row.role == "user"), None)
        if prev_user:
            retrieval_query = f"{prev_user} {question}"

    # Auto-detect product scope in global chat when no product_id is passed
    ambiguous_products: list[Product] = []
    if scoped_product is None:
        direct_matches = _detect_products_in_text(db, question)
        if len(direct_matches) == 1:
            scoped_product = direct_matches[0]
        elif len(direct_matches) > 1:
            ambiguous_products = direct_matches
        elif recent_rows:
            hist_text = " ".join(r.content for r in recent_rows if r.role == "user")
            hist_matches = _detect_products_in_text(db, hist_text)
            if len(hist_matches) == 1:
                scoped_product = hist_matches[0]

    top_k = int(getattr(settings, "RAG_TOP_K", 8) or 8)
    min_score = settings.RETRIEVAL_MIN_SCORE

    if ambiguous_products:
        names = ", ".join(p.name for p in ambiguous_products[:4])
        answer_text = (
            f"Your question mentions multiple products ({names}). "
            "Please select a specific product or specify one instrument so I only retrieve from its approved manual."
        )
        abstained = True
        suggest_ticket = False
        sources_dicts: list[dict] = []
    else:
        with use_rag_db(db):
            if scoped_product is not None:
                chunks = _call_retrieve(
                    retrieval_query,
                    k=top_k,
                    product_id=scoped_product.id,
                    product=scoped_product.name,
                )
                # In stub test mode or legacy chunks lacking product_id, only keep chunks matching product if product_id exists
                chunks = [
                    c
                    for c in chunks
                    if not c.get("product_id") or c.get("product_id") == scoped_product.id
                ]
            else:
                chunks = _call_retrieve(retrieval_query, k=top_k)

        qualified = [c for c in chunks if float(c.get("score", 0.0)) >= min_score]
        best_score = max((float(c.get("score", 0.0)) for c in chunks), default=0.0)

        # Prevent cross-product mixing in unscoped global chat by locking onto top matching product when multiple exist
        if scoped_product is None and qualified:
            top_pid = qualified[0].get("product_id")
            if top_pid:
                qualified = [
                    c for c in qualified if not c.get("product_id") or c.get("product_id") == top_pid
                ]
                scoped_product = db.get(Product, top_pid)

        abstained = False
        suggest_ticket = False
        sources_dicts = []

        if not chunks or best_score < min_score or not qualified:
            answer_text = ABSTAIN_MESSAGE
            abstained = True
            suggest_ticket = True
        else:
            try:
                raw_reply = _call_generate_answer(
                    question,
                    qualified,
                    history,
                    scoped_product.name if scoped_product else None,
                )
            except llm.LLMServiceError as exc:
                db.rollback()
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail=str(exc),
                ) from exc

            cleaned_reply = str(raw_reply).strip()
            if cleaned_reply == "NO_ANSWER" or cleaned_reply.startswith("NO_ANSWER"):
                answer_text = ABSTAIN_MESSAGE
                abstained = True
                suggest_ticket = True
            else:
                answer_text = cleaned_reply
                sources_dicts = _build_sources_from_chunks(qualified)

    if not conv.title or conv.title == "New chat":
        conv.title = question[:60]

    now = utc_now()
    user_msg = Message(
        conversation_id=conv.id,
        role="user",
        content=question,
        sources=[],
        abstained=False,
        created_at=now,
    )
    assistant_msg = Message(
        conversation_id=conv.id,
        role="assistant",
        content=answer_text,
        sources=sources_dicts,
        abstained=abstained,
        created_at=utc_now(),
    )
    db.add(conv)
    db.add(user_msg)
    db.add(assistant_msg)
    db.commit()
    db.refresh(assistant_msg)

    return ChatQueryResponse(
        id=assistant_msg.id,
        conversation_id=conv.id,
        role="assistant",
        answer=answer_text,
        content=answer_text,
        sources=_normalize_sources(sources_dicts),
        product_id=scoped_product.id if scoped_product else None,
        product_name=scoped_product.name if scoped_product else None,
        abstained=abstained,
        suggest_ticket=suggest_ticket,
        used_fallback=False,
        question=question if abstained else None,
        created_at=assistant_msg.created_at,
    )

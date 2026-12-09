from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models.user import User
from app.schemas.chat import (
    ChatMessageListResponse,
    ChatQueryRequest,
    ChatQueryResponse,
    ConversationCreateRequest,
    ConversationDetailResponse,
    ConversationListResponse,
    ConversationSummaryOut,
)
from app.services import chat_service

router = APIRouter(prefix="/chat", tags=["chat"])


@router.post("/query", response_model=ChatQueryResponse)
def query_assistant(
    payload: ChatQueryRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ChatQueryResponse:
    """Answer a distributor or admin question strictly from approved documentation."""
    chat_service.enforce_rate_limit(current_user.id)
    return chat_service.ask_question(
        db,
        user=current_user,
        raw_question=payload.question,
        conversation_id=payload.conversation_id,
        product_id=payload.product_id,
    )


@router.get("/conversations", response_model=ConversationListResponse)
def list_user_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ConversationListResponse:
    """List the current user's conversations ordered by most recent message."""
    return ConversationListResponse(items=chat_service.list_conversations(db, current_user))


@router.post(
    "/conversations",
    response_model=ConversationSummaryOut,
    status_code=status.HTTP_201_CREATED,
)
def create_user_conversation(
    payload: ConversationCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ConversationSummaryOut:
    """Create an empty conversation owned by the current user."""
    return chat_service.create_conversation(db, current_user, title=payload.title)


@router.get("/conversations/{conversation_id}", response_model=ConversationDetailResponse)
def get_user_conversation(
    conversation_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ConversationDetailResponse:
    """Fetch a conversation and its ordered messages for the owner (404 on others)."""
    return chat_service.get_conversation_detail(db, current_user, conversation_id)


@router.get(
    "/conversations/{conversation_id}/messages",
    response_model=ChatMessageListResponse,
)
def list_conversation_messages(
    conversation_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ChatMessageListResponse:
    """Return ordered messages for a user-owned conversation (frontend adapter path)."""
    detail = chat_service.get_conversation_detail(db, current_user, conversation_id)
    return ChatMessageListResponse(items=detail.items)

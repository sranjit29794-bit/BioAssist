from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class ChatSourceOut(BaseModel):
    id: str | None = None
    doc_id: str | None = None
    document: str
    doc_title: str | None = None
    version: str = "v1.0"
    doc_type: str = "Approved manual"
    page: int
    section_heading: str | None = None
    product_id: str | None = None
    product_name: str | None = None
    snippet: str


class ChatQueryRequest(BaseModel):
    question: str = Field(max_length=2000)
    conversation_id: str | None = None
    product_id: str | None = None


class ChatQueryResponse(BaseModel):
    id: str
    conversation_id: str
    role: Literal["assistant"] = "assistant"
    answer: str
    content: str
    sources: list[ChatSourceOut]
    product_id: str | None = None
    product_name: str | None = None
    abstained: bool
    suggest_ticket: bool
    used_fallback: bool = False
    question: str | None = None
    created_at: datetime


class ConversationCreateRequest(BaseModel):
    title: str = Field(default="New chat", max_length=255)


class ConversationSummaryOut(BaseModel):
    id: str
    title: str
    preview: str = ""
    updated_at: datetime
    created_at: datetime
    message_count: int


class ConversationListResponse(BaseModel):
    items: list[ConversationSummaryOut]


class ChatMessageOut(BaseModel):
    id: str
    conversation_id: str
    role: Literal["user", "assistant"]
    content: str
    sources: list[ChatSourceOut] = Field(default_factory=list)
    abstained: bool = False
    suggest_ticket: bool = False
    question: str | None = None
    created_at: datetime


class ChatMessageListResponse(BaseModel):
    items: list[ChatMessageOut]


class ConversationDetailResponse(BaseModel):
    id: str
    title: str
    created_at: datetime
    updated_at: datetime
    message_count: int
    items: list[ChatMessageOut]
    messages: list[ChatMessageOut]

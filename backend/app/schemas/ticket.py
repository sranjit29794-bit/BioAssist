from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

TicketPriority = Literal["low", "medium", "high"]
TicketStatus = Literal["open", "in_progress", "resolved"]


class TicketAttachmentOut(BaseModel):
    name: str
    stored_name: str | None = None
    size_kb: int = 0
    url: str | None = None


class TicketTimelineEntry(BaseModel):
    status: str
    at: datetime
    note: str = ""


class TicketThreadEntry(BaseModel):
    id: str
    author: str
    role: Literal["distributor", "support"]
    body: str
    at: datetime


class TicketUpdateEntry(BaseModel):
    id: str
    author: str
    message: str
    new_status: str | None = None
    created_at: datetime


class TicketOut(BaseModel):
    id: str
    ticket_no: str
    uuid: str
    distributor_id: str
    distributor_name: str
    distributor_company: str
    subject: str
    description: str
    product_id: str | None = None
    product_name: str = "—"
    category: str
    priority: TicketPriority
    status: TicketStatus
    created_at: datetime
    updated_at: datetime
    resolved_at: datetime | None = None
    assigned_to: str | None = None
    attachments: list[TicketAttachmentOut] = Field(default_factory=list)
    timeline: list[TicketTimelineEntry] = Field(default_factory=list)
    thread: list[TicketThreadEntry] = Field(default_factory=list)
    updates: list[TicketUpdateEntry] = Field(default_factory=list)


class TicketListResponse(BaseModel):
    items: list[TicketOut]
    total: int


class TicketCreatePayload(BaseModel):
    subject: str = Field(min_length=1, max_length=255)
    description: str = Field(min_length=1, max_length=8000)
    priority: TicketPriority = "medium"
    category: str = Field(default="Other", min_length=1, max_length=60)
    product_id: str | None = None
    attachments: list[str | dict] = Field(default_factory=list)


class TicketCommentPayload(BaseModel):
    body: str | None = Field(default=None, max_length=4000)
    message: str | None = Field(default=None, max_length=4000)

    def resolve_body(self) -> str:
        text = (self.body if self.body is not None else self.message) or ""
        return text.strip()


class TicketAdminUpdatePayload(BaseModel):
    status: TicketStatus | None = None
    assigned_to: str | None = Field(default=None, max_length=255)
    priority: TicketPriority | None = None
    reply: str | None = Field(default=None, max_length=4000)


class TicketReplyPayload(BaseModel):
    body: str | None = Field(default=None, max_length=4000)
    message: str | None = Field(default=None, max_length=4000)
    status: TicketStatus | None = None

    def resolve_body(self) -> str:
        text = (self.body if self.body is not None else self.message) or ""
        return text.strip()


class TeamListResponse(BaseModel):
    items: list[str]

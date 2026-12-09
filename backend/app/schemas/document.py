from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

DocumentStatus = Literal["complete", "incomplete", "rejected"]
DocumentReason = Literal["missing_fields", "wrong_document", "unreadable"] | None
AllowedDocType = Literal["GST Certificate", "Trade License", "KYC Form", "Agreement"]


class DocumentFieldOut(BaseModel):
    label: str
    value: str
    found: bool


class OnboardingSummaryOut(BaseModel):
    progress_percent: int = 0
    completed_steps: list[str] = Field(default_factory=list)
    next_step: str | None = None


class ValidationDocumentOut(BaseModel):
    id: str
    name: str
    doc_type: str
    status: DocumentStatus
    reason: DocumentReason = None
    message: str | None = None
    detected_type: str | None = None
    size_kb: int = 0
    uploaded_at: datetime
    fields: list[DocumentFieldOut] = Field(default_factory=list)
    extracted: dict[str, str | None] = Field(default_factory=dict)
    missing_fields: list[str] = Field(default_factory=list)
    url: str | None = None
    onboarding: OnboardingSummaryOut | None = None


class ValidationDocumentListResponse(BaseModel):
    items: list[ValidationDocumentOut]
    total: int

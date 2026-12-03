from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

DocumentStatus = Literal["complete", "incomplete"]
AllowedDocType = Literal["GST Certificate", "Trade License", "KYC Form", "Agreement"]


class DocumentFieldOut(BaseModel):
    label: str
    value: str
    found: bool


class ValidationDocumentOut(BaseModel):
    id: str
    name: str
    doc_type: str
    status: DocumentStatus
    size_kb: int = 0
    uploaded_at: datetime
    fields: list[DocumentFieldOut] = Field(default_factory=list)
    extracted: dict[str, str | None] = Field(default_factory=dict)
    missing_fields: list[str] = Field(default_factory=list)
    url: str | None = None


class ValidationDocumentListResponse(BaseModel):
    items: list[ValidationDocumentOut]
    total: int

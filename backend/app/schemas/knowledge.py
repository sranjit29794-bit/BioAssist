from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

ManualStatus = Literal["uploaded", "processing", "indexed", "failed"]


class KnowledgeManualOut(BaseModel):
    id: str
    title: str
    product_id: str
    product_name: str
    product_sku: str
    version: str
    file_name: str
    stored_name: str
    size_kb: int = 0
    pages: int | None = None
    chunks: int = 0
    chunk_count: int = 0
    status: ManualStatus
    error: str | None = None
    uploaded_at: datetime
    indexed_at: datetime | None = None
    url: str | None = None


class KnowledgeManualListResponse(BaseModel):
    items: list[KnowledgeManualOut]
    total: int


class KnowledgeManualDeleteResponse(BaseModel):
    deleted: bool = True
    id: str
    detail: str = "Manual deleted."
    warning: str | None = None

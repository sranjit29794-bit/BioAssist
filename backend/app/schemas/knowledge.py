from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

ManualStatus = Literal[
    "uploaded",
    "extracting",
    "chunking",
    "embedding",
    "indexing",
    "processing",
    "indexed",
    "failed",
]


class KnowledgeManualOut(BaseModel):
    id: str
    title: str
    document_type: str = "Operator Manual"
    product_id: str
    product_name: str
    product_sku: str
    version: str
    is_active: bool = True
    file_name: str
    stored_name: str
    size_kb: int = 0
    pages: int | None = None
    chunks: int = 0
    chunk_count: int = 0
    status: ManualStatus
    error: str | None = None
    uploaded_by_name: str | None = None
    uploaded_at: datetime
    indexed_at: datetime | None = None
    url: str | None = None


class KnowledgeStatsOut(BaseModel):
    total_products: int = 0
    total_documents: int = 0
    indexed_documents: int = 0
    indexed_chunks: int = 0
    failed_documents: int = 0
    processing_documents: int = 0


class KnowledgeManualListResponse(BaseModel):
    items: list[KnowledgeManualOut]
    total: int
    stats: KnowledgeStatsOut | None = None


class KnowledgeStatusPatchRequest(BaseModel):
    is_active: bool


class ExtractedProductSpec(BaseModel):
    label: str
    value: str


class ExtractedProductFields(BaseModel):
    name: str = ""
    model_number: str = ""
    manufacturer: str = ""
    sku: str = ""
    category: str = ""
    description: str = ""
    specs: list[ExtractedProductSpec] = Field(default_factory=list)


class KnowledgeExtractProductResponse(BaseModel):
    file_name: str
    page_count: int
    extracted: ExtractedProductFields
    existing_categories: list[str] = Field(default_factory=list)


class KnowledgeManualDeleteResponse(BaseModel):
    deleted: bool = True
    id: str
    detail: str = "Manual deleted."
    warning: str | None = None

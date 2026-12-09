from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator


class ProductSpecItem(BaseModel):
    label: str = Field(min_length=1, max_length=120)
    value: str = Field(min_length=1, max_length=255)


class ProductManualItem(BaseModel):
    id: str
    title: str
    document_type: str = "Operator Manual"
    version: str
    pages: int = 0
    is_active: bool = True
    url: str | None = None
    updated_at: datetime


class ProductVideoOut(BaseModel):
    id: str
    product_id: str
    storage_backend: str
    storage_path: str
    original_filename: str
    mime_type: str
    file_size: int
    playback_url: str
    created_at: datetime
    updated_at: datetime


class ProductBase(BaseModel):
    sku: str | None = Field(default=None, max_length=40)
    name: str = Field(min_length=1, max_length=200)
    model_number: str | None = Field(default=None, max_length=80)
    manufacturer: str | None = Field(default=None, max_length=120)
    category: str = Field(min_length=1, max_length=100)
    status: Literal["active", "inactive"] = "active"
    description: str = Field(default="", max_length=4000)
    specs: list[ProductSpecItem] = Field(default_factory=list)
    tests_per_hour: int = Field(default=0, ge=0)
    sample_capacity: int = Field(default=0, ge=0)
    launch_date: datetime | None = None
    is_fictional: bool = True

    @field_validator("sku", "model_number", "manufacturer")
    @classmethod
    def clean_optional_str(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class ProductCreate(ProductBase):
    pass


class ProductUpdate(BaseModel):
    sku: str | None = Field(default=None, max_length=40)
    name: str | None = Field(default=None, min_length=1, max_length=200)
    model_number: str | None = Field(default=None, max_length=80)
    manufacturer: str | None = Field(default=None, max_length=120)
    category: str | None = Field(default=None, min_length=1, max_length=100)
    status: Literal["active", "inactive"] | None = None
    description: str | None = Field(default=None, max_length=4000)
    specs: list[ProductSpecItem] | None = None
    tests_per_hour: int | None = Field(default=None, ge=0)
    sample_capacity: int | None = Field(default=None, ge=0)
    launch_date: datetime | None = None
    is_fictional: bool | None = None


class ProductOut(BaseModel):
    id: str
    sku: str | None = None
    name: str
    model_number: str | None = None
    manufacturer: str | None = None
    category: str
    status: str
    summary: str
    description: str
    specs: list[ProductSpecItem]
    tests_per_hour: int
    sample_capacity: int
    launch_date: datetime | None = None
    manuals: list[ProductManualItem] = Field(default_factory=list)
    video: ProductVideoOut | None = None
    is_fictional: bool


class ProductListResponse(BaseModel):
    items: list[ProductOut]
    total: int


class CategoryListResponse(BaseModel):
    items: list[str]


class ProductDeleteResponse(BaseModel):
    deleted: bool = True
    id: str
    detail: str = "Product deleted"

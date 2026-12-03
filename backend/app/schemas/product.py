from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator


class ProductSpecItem(BaseModel):
    label: str = Field(min_length=1, max_length=120)
    value: str = Field(min_length=1, max_length=255)


class ProductManualItem(BaseModel):
    id: str
    title: str
    version: str
    pages: int = 0
    updated_at: datetime


class ProductBase(BaseModel):
    sku: str | None = Field(default=None, max_length=40)
    name: str = Field(min_length=1, max_length=200)
    category: str = Field(min_length=1, max_length=100)
    status: Literal["active", "inactive"] = "active"
    description: str = Field(min_length=1, max_length=4000)
    specs: list[ProductSpecItem] = Field(default_factory=list)
    tests_per_hour: int = Field(default=0, ge=0)
    sample_capacity: int = Field(default=0, ge=0)
    launch_date: datetime | None = None
    is_fictional: bool = True

    @field_validator("sku")
    @classmethod
    def clean_sku(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class ProductCreate(ProductBase):
    pass


class ProductUpdate(BaseModel):
    sku: str | None = Field(default=None, max_length=40)
    name: str | None = Field(default=None, min_length=1, max_length=200)
    category: str | None = Field(default=None, min_length=1, max_length=100)
    status: Literal["active", "inactive"] | None = None
    description: str | None = Field(default=None, min_length=1, max_length=4000)
    specs: list[ProductSpecItem] | None = None
    tests_per_hour: int | None = Field(default=None, ge=0)
    sample_capacity: int | None = Field(default=None, ge=0)
    launch_date: datetime | None = None
    is_fictional: bool | None = None


class ProductOut(BaseModel):
    id: str
    sku: str | None = None
    name: str
    category: str
    status: str
    summary: str
    description: str
    specs: list[ProductSpecItem]
    tests_per_hour: int
    sample_capacity: int
    launch_date: datetime | None = None
    manuals: list[ProductManualItem] = Field(default_factory=list)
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

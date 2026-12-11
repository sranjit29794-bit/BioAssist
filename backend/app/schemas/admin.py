from datetime import datetime
from typing import Literal
from pydantic import BaseModel, EmailStr, Field


class DistributorCreate(BaseModel):
    email: EmailStr


class DistributorUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    company: str | None = Field(default=None, min_length=1, max_length=200)
    is_active: bool | None = None
    status: Literal["active", "inactive"] | None = None


class DistributorOut(BaseModel):
    id: str
    name: str
    email: str
    company: str
    city: str | None = None
    status: Literal["active", "inactive"]
    is_active: bool
    onboarding_percent: int
    open_tickets: int
    joined_at: datetime
    must_change_password: bool


class DistributorListResponse(BaseModel):
    items: list[DistributorOut]


class DistributorCreateResponse(BaseModel):
    distributor: DistributorOut
    temporary_password: str


class ResetPasswordResponse(BaseModel):
    temporary_password: str

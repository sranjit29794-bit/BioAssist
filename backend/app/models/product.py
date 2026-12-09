from datetime import datetime

from sqlalchemy import Boolean, DateTime, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base
from app.models.user import new_uuid


class Product(Base):
    """Medical diagnostic device catalog entry."""

    __tablename__ = "products"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    sku: Mapped[str | None] = mapped_column(String(40), unique=True, index=True, nullable=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    model_number: Mapped[str | None] = mapped_column(String(80), nullable=True)
    manufacturer: Mapped[str | None] = mapped_column(String(120), nullable=True)
    category: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="active")
    description: Mapped[str] = mapped_column(Text, nullable=False)
    specs: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    tests_per_hour: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    sample_capacity: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    launch_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    is_fictional: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

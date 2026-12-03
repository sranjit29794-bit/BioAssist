from sqlalchemy import Boolean, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base
from app.models.user import new_uuid


class Product(Base):
    """Medical diagnostic device catalog entry."""

    __tablename__ = "products"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    category: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    specs: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    is_fictional: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

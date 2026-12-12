from datetime import datetime

from pgvector.sqlalchemy import Vector
from sqlalchemy import Boolean, DateTime, ForeignKey, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base
from app.models.user import utc_now

EMBEDDING_DIM = 384


class KnowledgeChunk(Base):
    """Vector chunk extracted from a product manual and stored in PostgreSQL pgvector."""

    __tablename__ = "knowledge_chunks"
    __table_args__ = (
        UniqueConstraint("chunk_id", name="uq_knowledge_chunks_chunk_id"),
        UniqueConstraint(
            "document_id",
            "page_number",
            "chunk_index",
            name="uq_knowledge_chunks_doc_page_idx",
        ),
        Index("ix_knowledge_chunks_product_active", "product_id", "active_status"),
    )

    id: Mapped[str] = mapped_column(String(120), primary_key=True)
    chunk_id: Mapped[str] = mapped_column(String(120), nullable=False)
    document_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("knowledge_documents.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    product_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("products.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    product_name: Mapped[str] = mapped_column(String(200), nullable=False)
    document_name: Mapped[str] = mapped_column(String(255), nullable=False)
    document_version: Mapped[str] = mapped_column(String(40), nullable=False, default="v1.0")
    document_type: Mapped[str] = mapped_column(String(60), nullable=False, default="Operator Manual")
    page_number: Mapped[int] = mapped_column(Integer, nullable=False)
    section_heading: Mapped[str] = mapped_column(String(200), nullable=False, default="General")
    chunk_index: Mapped[int] = mapped_column(Integer, nullable=False)
    active_status: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    embedding: Mapped[list[float]] = mapped_column(Vector(EMBEDDING_DIM), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)

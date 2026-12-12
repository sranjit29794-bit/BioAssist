"""Enable pgvector extension, create knowledge_chunks table, HNSW index, RLS, and match_knowledge_chunks function.

Revision ID: 0007_pgvector_knowledge_chunks
Revises: 0006_user_city
Create Date: 2026-12-12 01:00:00.000000
"""
from typing import Sequence, Union

from alembic import op
import pgvector.sqlalchemy
import sqlalchemy as sa

revision: str = "0007_pgvector_knowledge_chunks"
down_revision: Union[str, Sequence[str], None] = "0006_user_city"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


_MATCH_FN_SQL = """
CREATE OR REPLACE FUNCTION public.match_knowledge_chunks(
    query_embedding vector(384),
    match_count integer DEFAULT 24,
    filter_product_id text DEFAULT NULL,
    filter_product_name text DEFAULT NULL,
    only_active boolean DEFAULT true
)
RETURNS TABLE (
    id varchar,
    chunk_id varchar,
    document_id varchar,
    product_id varchar,
    product_name varchar,
    document_name varchar,
    document_version varchar,
    document_type varchar,
    page_number integer,
    section_heading varchar,
    chunk_index integer,
    active_status boolean,
    content text,
    score double precision
)
LANGUAGE sql
STABLE
AS $$
    SELECT
        kc.id,
        kc.chunk_id,
        kc.document_id,
        kc.product_id,
        kc.product_name,
        kc.document_name,
        kc.document_version,
        kc.document_type,
        kc.page_number,
        kc.section_heading,
        kc.chunk_index,
        kc.active_status,
        kc.content,
        GREATEST(0.0, LEAST(1.0, 1.0 - (kc.embedding <=> query_embedding)))::double precision AS score
    FROM public.knowledge_chunks kc
    WHERE (NOT only_active OR kc.active_status IS TRUE)
      AND (
          filter_product_id IS NULL
          OR filter_product_id = ''
          OR kc.product_id = filter_product_id
      )
      AND (
          (filter_product_id IS NOT NULL AND filter_product_id <> '')
          OR filter_product_name IS NULL
          OR filter_product_name = ''
          OR kc.product_name = filter_product_name
      )
    ORDER BY kc.embedding <=> query_embedding ASC
    LIMIT GREATEST(1, match_count);
$$;
"""


def upgrade() -> None:
    bind = op.get_bind()
    is_pg = bind.dialect.name == "postgresql"

    if is_pg:
        op.execute("CREATE EXTENSION IF NOT EXISTS vector")

    op.create_table(
        "knowledge_chunks",
        sa.Column("id", sa.String(length=120), nullable=False),
        sa.Column("chunk_id", sa.String(length=120), nullable=False),
        sa.Column("document_id", sa.String(length=36), nullable=False),
        sa.Column("product_id", sa.String(length=36), nullable=False),
        sa.Column("product_name", sa.String(length=200), nullable=False),
        sa.Column("document_name", sa.String(length=255), nullable=False),
        sa.Column("document_version", sa.String(length=40), nullable=False, server_default="v1.0"),
        sa.Column("document_type", sa.String(length=60), nullable=False, server_default="Operator Manual"),
        sa.Column("page_number", sa.Integer(), nullable=False),
        sa.Column("section_heading", sa.String(length=200), nullable=False, server_default="General"),
        sa.Column("chunk_index", sa.Integer(), nullable=False),
        sa.Column("active_status", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("embedding", pgvector.sqlalchemy.Vector(384), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["document_id"], ["knowledge_documents.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["product_id"], ["products.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("chunk_id", name="uq_knowledge_chunks_chunk_id"),
        sa.UniqueConstraint("document_id", "page_number", "chunk_index", name="uq_knowledge_chunks_doc_page_idx"),
    )
    op.create_index("ix_knowledge_chunks_document_id", "knowledge_chunks", ["document_id"], unique=False)
    op.create_index("ix_knowledge_chunks_product_id", "knowledge_chunks", ["product_id"], unique=False)
    op.create_index(
        "ix_knowledge_chunks_product_active",
        "knowledge_chunks",
        ["product_id", "active_status"],
        unique=False,
    )

    if is_pg:
        op.execute(
            "CREATE INDEX IF NOT EXISTS ix_knowledge_chunks_embedding_hnsw "
            "ON public.knowledge_chunks USING hnsw (embedding vector_cosine_ops)"
        )
        op.execute(_MATCH_FN_SQL)
        # Maintain RLS with zero anon policies per database rules.
        op.execute("ALTER TABLE public.knowledge_chunks ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    bind = op.get_bind()
    is_pg = bind.dialect.name == "postgresql"

    if is_pg:
        op.execute(
            "DROP FUNCTION IF EXISTS public.match_knowledge_chunks(vector, integer, text, text, boolean)"
        )
        op.execute("DROP INDEX IF EXISTS public.ix_knowledge_chunks_embedding_hnsw")

    op.drop_index("ix_knowledge_chunks_product_active", table_name="knowledge_chunks")
    op.drop_index("ix_knowledge_chunks_product_id", table_name="knowledge_chunks")
    op.drop_index("ix_knowledge_chunks_document_id", table_name="knowledge_chunks")
    op.drop_table("knowledge_chunks")

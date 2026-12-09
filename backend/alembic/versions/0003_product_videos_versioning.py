"""Product manufacturer/model fields, document versioning & detailed statuses, and product_videos table.

Revision ID: 0003_product_videos_versioning
Revises: 0002_phase_b_tickets_products
Create Date: 2026-12-09 23:45:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0003_product_videos_versioning"
down_revision: Union[str, Sequence[str], None] = "0002_phase_b_tickets_products"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_NEW_STATUS_CK = (
    "status IN ('uploaded', 'extracting', 'chunking', 'embedding', 'indexing', 'processing', 'indexed', 'failed')"
)
_OLD_STATUS_CK = "status IN ('uploaded', 'processing', 'indexed', 'failed')"


def upgrade() -> None:
    bind = op.get_bind()

    with op.batch_alter_table("products") as batch_op:
        batch_op.add_column(sa.Column("model_number", sa.String(length=80), nullable=True))
        batch_op.add_column(sa.Column("manufacturer", sa.String(length=120), nullable=True))

    with op.batch_alter_table("knowledge_documents") as batch_op:
        batch_op.add_column(
            sa.Column("document_type", sa.String(length=60), nullable=False, server_default="Operator Manual")
        )
        batch_op.add_column(
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true())
        )
        batch_op.add_column(sa.Column("page_count", sa.Integer(), nullable=True))
        batch_op.add_column(sa.Column("indexed_at", sa.DateTime(timezone=True), nullable=True))

    if bind.dialect.name == "postgresql":
        op.execute(
            "ALTER TABLE knowledge_documents DROP CONSTRAINT IF EXISTS ck_knowledge_documents_status"
        )
        op.create_check_constraint(
            "ck_knowledge_documents_status",
            "knowledge_documents",
            _NEW_STATUS_CK,
        )
        op.execute(
            "UPDATE knowledge_documents SET indexed_at = uploaded_at WHERE status = 'indexed' AND indexed_at IS NULL"
        )

    op.create_table(
        "product_videos",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("product_id", sa.String(length=36), nullable=False),
        sa.Column("storage_backend", sa.String(length=20), nullable=False, server_default="supabase"),
        sa.Column("storage_path", sa.String(length=500), nullable=False),
        sa.Column("original_filename", sa.String(length=255), nullable=False),
        sa.Column("mime_type", sa.String(length=100), nullable=False),
        sa.Column("file_size", sa.BigInteger(), nullable=False, server_default="0"),
        sa.Column("uploaded_by", sa.String(length=36), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["product_id"], ["products.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["uploaded_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_product_videos_product_id", "product_videos", ["product_id"], unique=True)

    if bind.dialect.name == "postgresql":
        # Maintain RLS with zero anon policies per database rules.
        op.execute("ALTER TABLE public.product_videos ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    bind = op.get_bind()

    op.drop_index("ix_product_videos_product_id", table_name="product_videos")
    op.drop_table("product_videos")

    if bind.dialect.name == "postgresql":
        op.execute(
            "ALTER TABLE knowledge_documents DROP CONSTRAINT IF EXISTS ck_knowledge_documents_status"
        )
        op.execute(
            "UPDATE knowledge_documents SET status = 'processing' "
            "WHERE status IN ('extracting', 'chunking', 'embedding', 'indexing')"
        )
        op.create_check_constraint(
            "ck_knowledge_documents_status",
            "knowledge_documents",
            _OLD_STATUS_CK,
        )

    with op.batch_alter_table("knowledge_documents") as batch_op:
        batch_op.drop_column("indexed_at")
        batch_op.drop_column("page_count")
        batch_op.drop_column("is_active")
        batch_op.drop_column("document_type")

    with op.batch_alter_table("products") as batch_op:
        batch_op.drop_column("manufacturer")
        batch_op.drop_column("model_number")

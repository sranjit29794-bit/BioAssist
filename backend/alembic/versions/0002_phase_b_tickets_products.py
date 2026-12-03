"""Phase B additions: product catalog UI columns, ticket timestamps/attachments, and ticket_no sequence.

Revision ID: 0002_phase_b_tickets_products
Revises: 0001_initial_schema
Create Date: 2026-12-03 18:10:00.000000
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0002_phase_b_tickets_products"
down_revision: Union[str, Sequence[str], None] = "0001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("products") as batch_op:
        batch_op.add_column(sa.Column("sku", sa.String(length=40), nullable=True))
        batch_op.add_column(
            sa.Column("status", sa.String(length=20), nullable=False, server_default="active")
        )
        batch_op.add_column(
            sa.Column("tests_per_hour", sa.Integer(), nullable=False, server_default="0")
        )
        batch_op.add_column(
            sa.Column("sample_capacity", sa.Integer(), nullable=False, server_default="0")
        )
        batch_op.add_column(sa.Column("launch_date", sa.DateTime(timezone=True), nullable=True))
        batch_op.create_index("ix_products_sku", ["sku"], unique=True)

    with op.batch_alter_table("tickets") as batch_op:
        batch_op.add_column(sa.Column("attachments", sa.JSON(), nullable=False, server_default="[]"))
        batch_op.add_column(sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True))
        batch_op.add_column(sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True))

    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute("CREATE SEQUENCE IF NOT EXISTS ticket_no_seq START WITH 1 INCREMENT BY 1")


def downgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute("DROP SEQUENCE IF EXISTS ticket_no_seq")

    with op.batch_alter_table("tickets") as batch_op:
        batch_op.drop_column("resolved_at")
        batch_op.drop_column("updated_at")
        batch_op.drop_column("attachments")

    with op.batch_alter_table("products") as batch_op:
        batch_op.drop_index("ix_products_sku")
        batch_op.drop_column("launch_date")
        batch_op.drop_column("sample_capacity")
        batch_op.drop_column("tests_per_hour")
        batch_op.drop_column("status")
        batch_op.drop_column("sku")

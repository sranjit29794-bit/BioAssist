"""Add reason/message and rejected status to validation_documents and link onboarding_steps required_docs.

Revision ID: 0005_onboarding_doc_validation
Revises: 0003_product_videos_versioning
Create Date: 2026-12-10 02:10:00.000000
"""
import json
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0005_onboarding_doc_validation"
down_revision: Union[str, Sequence[str], None] = "0003_product_videos_versioning"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_STEP_REQUIRED_DOCS = {
    1: ["GST Certificate", "Trade License"],
    2: ["KYC Form"],
    3: ["Agreement"],
    4: [],
    5: [],
}


def upgrade() -> None:
    bind = op.get_bind()

    with op.batch_alter_table("validation_documents") as batch_op:
        batch_op.add_column(sa.Column("reason", sa.String(length=40), nullable=True))
        batch_op.add_column(sa.Column("message", sa.Text(), nullable=True))

    if bind.dialect.name == "postgresql":
        op.execute(
            "ALTER TABLE validation_documents DROP CONSTRAINT IF EXISTS ck_validation_documents_status"
        )
        op.create_check_constraint(
            "ck_validation_documents_status",
            "validation_documents",
            "status IN ('complete', 'incomplete', 'rejected')",
        )

    # Idempotently align onboarding_steps.required_docs with the canonical document types
    for order_num, docs in _STEP_REQUIRED_DOCS.items():
        bind.execute(
            sa.text('UPDATE onboarding_steps SET required_docs = :docs WHERE "order" = :ord'),
            {"docs": json.dumps(docs), "ord": order_num},
        )


def downgrade() -> None:
    bind = op.get_bind()

    if bind.dialect.name == "postgresql":
        op.execute(
            "ALTER TABLE validation_documents DROP CONSTRAINT IF EXISTS ck_validation_documents_status"
        )
        op.execute(
            "UPDATE validation_documents SET status = 'incomplete' WHERE status = 'rejected'"
        )
        op.create_check_constraint(
            "ck_validation_documents_status",
            "validation_documents",
            "status IN ('complete', 'incomplete')",
        )

    with op.batch_alter_table("validation_documents") as batch_op:
        batch_op.drop_column("message")
        batch_op.drop_column("reason")

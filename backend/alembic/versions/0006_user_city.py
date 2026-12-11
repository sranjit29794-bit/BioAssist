"""Add nullable city column to users table.

Revision ID: 0006_user_city
Revises: 0005_onboarding_doc_validation
Create Date: 2026-12-10 03:45:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0006_user_city"
down_revision: Union[str, Sequence[str], None] = "0005_onboarding_doc_validation"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("city", sa.String(length=100), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "city")

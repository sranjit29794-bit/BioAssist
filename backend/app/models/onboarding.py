from datetime import datetime
from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base
from app.models.user import new_uuid


class OnboardingStep(Base):
    """Standard onboarding checklist step shared across distributors."""

    __tablename__ = "onboarding_steps"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    order: Mapped[int] = mapped_column(Integer, unique=True, nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    required_docs: Mapped[list] = mapped_column(JSON, nullable=False, default=list)


class UserOnboarding(Base):
    """Per-distributor completion status for each onboarding step."""

    __tablename__ = "user_onboarding"
    __table_args__ = (
        CheckConstraint(
            "status IN ('not_started', 'in_progress', 'done')",
            name="ck_user_onboarding_status",
        ),
    )

    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    step_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("onboarding_steps.id", ondelete="CASCADE"), primary_key=True
    )
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="not_started")
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

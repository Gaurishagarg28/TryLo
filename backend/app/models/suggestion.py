"""TryLo Tester Suggestion to Founder Database Model."""

from datetime import datetime, timezone
from typing import Optional, TYPE_CHECKING
import uuid
import sqlalchemy as sa
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.campaign import Campaign
    from app.models.startup import Startup
    from app.models.user import User


SUGGESTION_CATEGORIES = [
    "product_feature",
    "ux_improvement",
    "onboarding",
    "performance",
    "pricing_growth",
    "other",
]

SUGGESTION_IMPACTS = [
    "high",
    "medium",
    "nice_to_have",
]

SUGGESTION_STATUS_SUBMITTED = "submitted"
SUGGESTION_STATUS_UNDER_REVIEW = "under_review"
SUGGESTION_STATUS_PLANNED = "planned"
SUGGESTION_STATUS_IMPLEMENTED = "implemented"
SUGGESTION_STATUS_DECLINED = "declined"

ALLOWED_SUGGESTION_STATUSES = [
    SUGGESTION_STATUS_SUBMITTED,
    SUGGESTION_STATUS_UNDER_REVIEW,
    SUGGESTION_STATUS_PLANNED,
    SUGGESTION_STATUS_IMPLEMENTED,
    SUGGESTION_STATUS_DECLINED,
]


class TesterSuggestion(Base):
    """
    SQLAlchemy 2.x TesterSuggestion entity.
    Stores product, UX, onboarding, and growth suggestions submitted by testers directly to founders.
    """

    __tablename__ = "tester_suggestions"
    __table_args__ = (
        sa.CheckConstraint(
            "category IN ('product_feature', 'ux_improvement', 'onboarding', 'performance', 'pricing_growth', 'other')",
            name="check_valid_suggestion_category",
        ),
        sa.CheckConstraint(
            "impact_level IN ('high', 'medium', 'nice_to_have')",
            name="check_valid_suggestion_impact",
        ),
        sa.CheckConstraint(
            "status IN ('submitted', 'under_review', 'planned', 'implemented', 'declined')",
            name="check_valid_suggestion_status",
        ),
        sa.Index("ix_tester_suggestions_camp_status", "campaign_id", "status"),
        sa.Index("ix_tester_suggestions_startup_created", "startup_id", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        sa.Uuid,
        primary_key=True,
        default=uuid.uuid4,
    )
    campaign_id: Mapped[uuid.UUID] = mapped_column(
        sa.Uuid,
        sa.ForeignKey("campaigns.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    startup_id: Mapped[uuid.UUID] = mapped_column(
        sa.Uuid,
        sa.ForeignKey("startups.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    tester_id: Mapped[uuid.UUID] = mapped_column(
        sa.Uuid,
        sa.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    category: Mapped[str] = mapped_column(
        sa.String(40),
        nullable=False,
        default="product_feature",
        index=True,
    )
    impact_level: Mapped[str] = mapped_column(
        sa.String(30),
        nullable=False,
        default="medium",
    )
    title: Mapped[str] = mapped_column(
        sa.String(200),
        nullable=False,
    )
    suggestion_body: Mapped[str] = mapped_column(
        sa.Text,
        nullable=False,
    )
    expected_benefit: Mapped[Optional[str]] = mapped_column(
        sa.Text,
        nullable=True,
    )
    status: Mapped[str] = mapped_column(
        sa.String(30),
        nullable=False,
        default=SUGGESTION_STATUS_SUBMITTED,
        index=True,
    )
    founder_reply: Mapped[Optional[str]] = mapped_column(
        sa.Text,
        nullable=True,
    )
    founder_replied_at: Mapped[Optional[datetime]] = mapped_column(
        sa.DateTime(timezone=True),
        nullable=True,
    )
    is_endorsed_by_founder: Mapped[bool] = mapped_column(
        sa.Boolean,
        nullable=False,
        default=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        server_default=sa.func.now(),
        index=True,
    )
    updated_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        server_default=sa.func.now(),
    )

    campaign: Mapped["Campaign"] = relationship("Campaign")
    startup: Mapped["Startup"] = relationship("Startup")
    tester: Mapped["User"] = relationship("User")

    def __repr__(self) -> str:
        return (
            f"<TesterSuggestion id={self.id!r} campaign_id={self.campaign_id!r} "
            f"tester_id={self.tester_id!r} status={self.status!r}>"
        )

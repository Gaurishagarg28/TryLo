"""TryLo Shadow-Twin Behavioral App Graph & Bug Reproduction Models."""

import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, TYPE_CHECKING
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.campaign import Campaign
    from app.models.feedback import FeedbackSubmission

JsonStructureType = postgresql.JSONB().with_variant(sa.JSON(), "sqlite")
JsonListType = postgresql.JSONB().with_variant(sa.JSON(), "sqlite")


class ShadowTwinGraph(Base):
    """
    Stores the live topological behavioral state graph for a Campaign's target product,
    fusing autonomous AI Chaos Swarm exploration with real human tester telemetry.
    """

    __tablename__ = "shadow_twin_graphs"
    __table_args__ = (
        sa.UniqueConstraint("campaign_id", name="uq_shadow_twin_graph_campaign"),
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
    target_url: Mapped[Optional[str]] = mapped_column(
        sa.String(500),
        nullable=True,
    )
    crawl_mode: Mapped[str] = mapped_column(
        sa.String(40),
        nullable=False,
        default="hybrid_swarm",
    )
    status: Mapped[str] = mapped_column(
        sa.String(30),
        nullable=False,
        default="completed",
    )
    nodes: Mapped[List[Dict[str, Any]]] = mapped_column(
        JsonListType,
        nullable=False,
        default=list,
    )
    edges: Mapped[List[Dict[str, Any]]] = mapped_column(
        JsonListType,
        nullable=False,
        default=list,
    )
    coverage_metrics: Mapped[Dict[str, Any]] = mapped_column(
        JsonStructureType,
        nullable=False,
        default=dict,
    )
    swarm_logs: Mapped[List[Dict[str, Any]]] = mapped_column(
        JsonListType,
        nullable=False,
        default=list,
    )
    last_crawled_at: Mapped[Optional[datetime]] = mapped_column(
        sa.DateTime(timezone=True),
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        server_default=sa.func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        server_default=sa.func.now(),
    )

    campaign: Mapped["Campaign"] = relationship("Campaign")


class ShadowBugReproduction(Base):
    """
    Stores deterministic sandbox bug reproduction traces for human tester feedback
    submissions, linking directly to the matched Shadow-Twin UI state node and
    providing an escrow release verification recommendation.
    """

    __tablename__ = "shadow_bug_reproductions"
    __table_args__ = (
        sa.Index("ix_shadow_repro_feedback_created", "feedback_id", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        sa.Uuid,
        primary_key=True,
        default=uuid.uuid4,
    )
    feedback_id: Mapped[uuid.UUID] = mapped_column(
        sa.Uuid,
        sa.ForeignKey("feedback_submissions.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    campaign_id: Mapped[uuid.UUID] = mapped_column(
        sa.Uuid,
        sa.ForeignKey("campaigns.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    target_url: Mapped[Optional[str]] = mapped_column(
        sa.String(500),
        nullable=True,
    )
    repro_status: Mapped[str] = mapped_column(
        sa.String(30),
        nullable=False,
        default="reproduced",
    )
    reproducible: Mapped[bool] = mapped_column(
        sa.Boolean,
        nullable=False,
        default=True,
    )
    confidence_score: Mapped[int] = mapped_column(
        sa.Integer,
        nullable=False,
        default=85,
    )
    execution_mode: Mapped[str] = mapped_column(
        sa.String(50),
        nullable=False,
        default="hybrid_trace_replay",
    )
    duration_ms: Mapped[int] = mapped_column(
        sa.Integer,
        nullable=False,
        default=0,
    )
    matched_node_id: Mapped[Optional[str]] = mapped_column(
        sa.String(100),
        nullable=True,
    )
    step_trace: Mapped[List[Dict[str, Any]]] = mapped_column(
        JsonListType,
        nullable=False,
        default=list,
    )
    console_errors_captured: Mapped[List[str]] = mapped_column(
        JsonListType,
        nullable=False,
        default=list,
    )
    network_failures_captured: Mapped[List[Dict[str, Any]]] = mapped_column(
        JsonListType,
        nullable=False,
        default=list,
    )
    root_cause_hypothesis: Mapped[str] = mapped_column(
        sa.Text,
        nullable=False,
        default="",
    )
    escrow_recommendation: Mapped[str] = mapped_column(
        sa.String(40),
        nullable=False,
        default="unlock_payout",
    )
    created_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        server_default=sa.func.now(),
    )

    feedback: Mapped["FeedbackSubmission"] = relationship("FeedbackSubmission")
    campaign: Mapped["Campaign"] = relationship("Campaign")

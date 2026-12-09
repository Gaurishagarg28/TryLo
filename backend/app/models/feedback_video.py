"""TryLo Feedback Video Binary Storage Model."""

import uuid
from datetime import datetime, timezone
from typing import Optional
import sqlalchemy as sa
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class FeedbackVideo(Base):
    """
    Stores tester-attached screen recording & reproduction video binaries in PostgreSQL
    so uploaded feedback videos persist reliably across ephemeral Render deployments.
    """

    __tablename__ = "feedback_videos"

    filename: Mapped[str] = mapped_column(
        sa.String(120),
        primary_key=True,
    )
    uploader_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        sa.Uuid,
        sa.ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    content_type: Mapped[str] = mapped_column(
        sa.String(100),
        nullable=False,
        default="video/webm",
    )
    size_bytes: Mapped[int] = mapped_column(
        sa.Integer,
        nullable=False,
    )
    data: Mapped[bytes] = mapped_column(
        sa.LargeBinary,
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        server_default=sa.func.now(),
    )

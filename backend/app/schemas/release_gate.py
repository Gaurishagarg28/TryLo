"""Pydantic Schemas for TryLo GitHub PR Release Gate."""

from datetime import datetime
from typing import List, Optional
import uuid
from pydantic import BaseModel, Field


class ReleaseGateCheckItem(BaseModel):
    key: str
    label: str
    status: str  # pass | warn | fail
    detail: str


class ReleaseGateBlockerItem(BaseModel):
    feedback_id: str
    title: str
    severity: str
    status: str
    created_at: datetime


class ReleaseGateCounts(BaseModel):
    total_bugs: int = 0
    open_critical: int = 0
    open_high: int = 0
    open_medium_low: int = 0
    needs_retest: int = 0
    resolved_bugs: int = 0
    task_coverage_pct: float = 0.0
    shadow_coverage_pct: Optional[float] = None


class ReleaseGateStatusResponse(BaseModel):
    campaign_id: uuid.UUID
    campaign_title: str
    gate_status: str  # pass | warn | blocked
    passed: bool
    readiness_score: int
    verdict_summary: str
    counts: ReleaseGateCounts
    checks: List[ReleaseGateCheckItem] = Field(default_factory=list)
    blockers: List[ReleaseGateBlockerItem] = Field(default_factory=list)
    gate_token: str
    status_endpoint_url: str
    badge_svg_url: str
    github_action_yaml: str

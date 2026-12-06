"""Pydantic Schemas for TryLo Shadow-Twin Behavioral App Graph & Bug Reproduction."""

from datetime import datetime
from typing import Any, Dict, List, Optional
import uuid
from pydantic import BaseModel, ConfigDict, Field


class ShadowGraphNode(BaseModel):
    id: str
    route: str
    label: str
    dom_simhash: str
    status_code: int = 200
    source: str = "ai_swarm"  # ai_swarm | human_tester | both | unexplored
    ai_visits: int = 0
    human_visits: int = 0
    bug_count: int = 0
    friction_score: int = 0
    latency_ms: int = 0
    console_errors: List[str] = Field(default_factory=list)
    interactive_elements: int = 0
    task_id: Optional[str] = None
    x: int = 100
    y: int = 200


class ShadowGraphEdge(BaseModel):
    id: str
    source_id: str
    target_id: str
    action_label: str
    actor: str = "ai_swarm"
    success_rate: int = 100
    avg_duration_ms: int = 0
    error_count: int = 0


class ShadowDivergenceAlert(BaseModel):
    node_id: str
    route: str
    label: str
    severity: str
    message: str


class ShadowCoverageMetrics(BaseModel):
    total_states: int = 0
    ai_explored_count: int = 0
    human_explored_count: int = 0
    overlap_count: int = 0
    unexplored_blind_spots: int = 0
    overall_coverage_pct: float = 0.0
    human_ai_divergence_score: int = 0
    divergence_alerts: List[ShadowDivergenceAlert] = Field(default_factory=list)


class ShadowSwarmLogEntry(BaseModel):
    agent_name: str
    step: int
    url: str
    dom_hash: str
    status: str
    duration_ms: int
    finding: str


class ShadowTwinCrawlRequest(BaseModel):
    target_url: Optional[str] = Field(None, max_length=500)
    swarm_intensity: str = Field("quick", pattern="^(quick|deep)$")


class ShadowTwinGraphResponse(BaseModel):
    id: uuid.UUID
    campaign_id: uuid.UUID
    target_url: Optional[str] = None
    crawl_mode: str
    status: str
    nodes: List[ShadowGraphNode] = Field(default_factory=list)
    edges: List[ShadowGraphEdge] = Field(default_factory=list)
    coverage_metrics: ShadowCoverageMetrics
    swarm_logs: List[ShadowSwarmLogEntry] = Field(default_factory=list)
    last_crawled_at: Optional[datetime] = None
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ShadowReproStepItem(BaseModel):
    step_num: int
    action: str
    selector_or_endpoint: str
    expected: str
    observed: str
    status: str  # pass | fail | warn
    http_status: Optional[int] = None
    latency_ms: int = 0
    dom_hash: str


class ShadowReproduceRequest(BaseModel):
    target_url: Optional[str] = Field(None, max_length=500)


class ShadowBugReproductionResponse(BaseModel):
    id: uuid.UUID
    feedback_id: uuid.UUID
    campaign_id: uuid.UUID
    target_url: Optional[str] = None
    repro_status: str
    reproducible: bool
    confidence_score: int
    execution_mode: str
    duration_ms: int
    matched_node_id: Optional[str] = None
    step_trace: List[ShadowReproStepItem] = Field(default_factory=list)
    console_errors_captured: List[str] = Field(default_factory=list)
    network_failures_captured: List[Dict[str, Any]] = Field(default_factory=list)
    root_cause_hypothesis: str
    escrow_recommendation: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ShadowBugReproductionStatusResponse(BaseModel):
    has_reproduction: bool
    reproduction: Optional[ShadowBugReproductionResponse] = None


class FixVerifyAssertion(BaseModel):
    name: str
    status: str  # pass | fail | warn
    detail: str


class FixVerifyRequest(BaseModel):
    target_url: Optional[str] = Field(None, max_length=500)
    mark_resolved_on_pass: bool = False


class FixVerifyResponse(BaseModel):
    feedback_id: uuid.UUID
    target_url: Optional[str] = None
    engine_mode: str
    verdict: str  # verified_fixed | still_failing | inconclusive
    verified_fixed: bool
    checks_passed: int
    checks_total: int
    http_status: Optional[int] = None
    dom_hash: str
    duration_ms: int
    assertions: List[FixVerifyAssertion] = Field(default_factory=list)
    console_errors: List[str] = Field(default_factory=list)
    network_failures: List[Dict[str, Any]] = Field(default_factory=list)
    summary: str
    feedback_status: str
    status_updated: bool = False

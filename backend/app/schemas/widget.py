"""Pydantic Schemas for TryLo Embeddable Beta Widget."""

from datetime import datetime
from typing import Any, Dict, List, Optional
import uuid
from pydantic import BaseModel, Field


class WidgetTaskItem(BaseModel):
    id: str
    title: str
    description: Optional[str] = None


class WidgetSnippetResponse(BaseModel):
    campaign_id: uuid.UUID
    widget_token: str
    script_url: str
    script_tag: str
    sandbox_path: str
    widget_submissions_count: int = 0


class WidgetPublicConfigResponse(BaseModel):
    campaign_id: uuid.UUID
    campaign_title: str
    startup_name: str
    testing_tasks: List[WidgetTaskItem] = Field(default_factory=list)


class WidgetBugSubmitRequest(BaseModel):
    title: str = Field(..., min_length=3, max_length=255)
    description: str = Field(..., min_length=5, max_length=5000)
    severity: str = Field("high", pattern="^(low|medium|high|critical)$")
    task_id: Optional[str] = Field(None, max_length=100)
    tester_email: Optional[str] = Field(None, max_length=255)
    route_url: Optional[str] = Field(None, max_length=500)
    clicked_selector: Optional[str] = Field(None, max_length=300)
    viewport: Optional[str] = Field(None, max_length=80)
    user_agent: Optional[str] = Field(None, max_length=300)
    console_errors: List[str] = Field(default_factory=list)
    network_failures: List[Dict[str, Any]] = Field(default_factory=list)
    breadcrumbs: List[str] = Field(default_factory=list)


class WidgetBugSubmitResponse(BaseModel):
    feedback_id: uuid.UUID
    campaign_id: uuid.UUID
    title: str
    severity: str
    status: str
    created_at: datetime

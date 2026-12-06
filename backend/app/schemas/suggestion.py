"""Pydantic Schemas for Tester Suggestions to Founders."""

from datetime import datetime
from typing import List, Optional
import uuid
from pydantic import BaseModel, ConfigDict, Field


class SuggestionCampaignOption(BaseModel):
    campaign_id: uuid.UUID
    campaign_title: str
    startup_id: uuid.UUID
    startup_name: str
    product_type: Optional[str] = None
    is_enrolled: bool = False


class TesterSuggestionCreateRequest(BaseModel):
    campaign_id: uuid.UUID
    category: str = Field(
        "product_feature",
        pattern="^(product_feature|ux_improvement|onboarding|performance|pricing_growth|other)$",
    )
    impact_level: str = Field(
        "medium",
        pattern="^(high|medium|nice_to_have)$",
    )
    title: str = Field(..., min_length=4, max_length=200)
    suggestion_body: str = Field(..., min_length=10, max_length=4000)
    expected_benefit: Optional[str] = Field(None, max_length=1500)


class FounderSuggestionReviewRequest(BaseModel):
    status: str = Field(
        ...,
        pattern="^(submitted|under_review|planned|implemented|declined)$",
    )
    founder_reply: Optional[str] = Field(None, max_length=2500)
    is_endorsed_by_founder: Optional[bool] = None


class TesterSuggestionItemResponse(BaseModel):
    id: uuid.UUID
    campaign_id: uuid.UUID
    campaign_title: str
    startup_id: uuid.UUID
    startup_name: str
    tester_id: uuid.UUID
    tester_name: str
    tester_experience_level: Optional[str] = None
    tester_tier: int = 1
    category: str
    impact_level: str
    title: str
    suggestion_body: str
    expected_benefit: Optional[str] = None
    status: str
    founder_reply: Optional[str] = None
    founder_replied_at: Optional[datetime] = None
    is_endorsed_by_founder: bool = False
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TesterSuggestionStats(BaseModel):
    total: int = 0
    submitted: int = 0
    under_review: int = 0
    planned: int = 0
    implemented: int = 0
    declined: int = 0


class TesterSuggestionListResponse(BaseModel):
    items: List[TesterSuggestionItemResponse] = Field(default_factory=list)
    total: int = 0
    stats: TesterSuggestionStats = Field(default_factory=TesterSuggestionStats)

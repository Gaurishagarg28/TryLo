"""FastAPI Routes for TryLo GitHub PR Release Gate."""

import uuid
from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user, require_role
from app.db.session import get_db
from app.models.campaign import Campaign
from app.models.feedback import FeedbackSubmission
from app.models.shadow_twin import ShadowTwinGraph
from app.models.startup import Startup
from app.models.task_progress import CampaignTaskProgress
from app.models.user import User
from app.schemas.release_gate import ReleaseGateStatusResponse
from app.services.release_gate_service import (
    evaluate_campaign_release_gate,
    render_gate_badge_svg,
    verify_scoped_token,
)

router = APIRouter(tags=["Release Gate"])


def _load_campaign_gate_data(campaign: Campaign, db: Session, api_base_url: str) -> dict:
    feedbacks = list(
        db.scalars(
            select(FeedbackSubmission).where(FeedbackSubmission.campaign_id == campaign.id)
        ).all()
    )
    progress_records = list(
        db.scalars(
            select(CampaignTaskProgress).where(CampaignTaskProgress.campaign_id == campaign.id)
        ).all()
    )
    shadow_graph = db.scalar(
        select(ShadowTwinGraph).where(ShadowTwinGraph.campaign_id == campaign.id)
    )
    return evaluate_campaign_release_gate(
        campaign=campaign,
        feedbacks=feedbacks,
        progress_records=progress_records,
        shadow_graph=shadow_graph,
        api_base_url=api_base_url,
    )


@router.get(
    "/api/founder/campaigns/{campaign_id}/release-gate",
    response_model=ReleaseGateStatusResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(require_role(["founder"]))],
    summary="Evaluate GitHub PR Release Gate status for an owned campaign",
)
def get_founder_campaign_release_gate(
    campaign_id: uuid.UUID,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReleaseGateStatusResponse:
    campaign = db.scalar(
        select(Campaign)
        .options(joinedload(Campaign.startup))
        .join(Startup, Campaign.startup_id == Startup.id)
        .where(
            Campaign.id == campaign_id,
            Startup.owner_id == current_user.id,
        )
    )
    if campaign is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Campaign not found.",
        )

    base_url = str(request.base_url).rstrip("/")
    data = _load_campaign_gate_data(campaign, db, api_base_url=base_url)
    return ReleaseGateStatusResponse(**data)


@router.get(
    "/api/release-gate/{campaign_id}/status",
    response_model=ReleaseGateStatusResponse,
    status_code=status.HTTP_200_OK,
    summary="Token-authenticated CI/CD Release Gate status endpoint",
)
def get_public_ci_release_gate_status(
    campaign_id: uuid.UUID,
    request: Request,
    response: Response,
    token: str = Query(..., min_length=8),
    strict: bool = Query(False, description="Return HTTP 412 when gate_status is blocked"),
    db: Session = Depends(get_db),
) -> ReleaseGateStatusResponse:
    if not verify_scoped_token("release-gate", campaign_id, token):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid release gate token.",
        )

    campaign = db.scalar(select(Campaign).where(Campaign.id == campaign_id))
    if campaign is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Campaign not found.",
        )

    base_url = str(request.base_url).rstrip("/")
    data = _load_campaign_gate_data(campaign, db, api_base_url=base_url)
    if strict and data["gate_status"] == "blocked":
        response.status_code = status.HTTP_412_PRECONDITION_FAILED
    return ReleaseGateStatusResponse(**data)


@router.get(
    "/api/release-gate/{campaign_id}/badge.svg",
    status_code=status.HTTP_200_OK,
    summary="SVG Release Gate status badge for GitHub PRs and READMEs",
)
def get_release_gate_badge_svg(
    campaign_id: uuid.UUID,
    request: Request,
    token: str = Query(..., min_length=8),
    db: Session = Depends(get_db),
) -> Response:
    if not verify_scoped_token("release-gate", campaign_id, token):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid release gate token.",
        )

    campaign = db.scalar(select(Campaign).where(Campaign.id == campaign_id))
    if campaign is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Campaign not found.",
        )

    base_url = str(request.base_url).rstrip("/")
    data = _load_campaign_gate_data(campaign, db, api_base_url=base_url)
    svg = render_gate_badge_svg(data["gate_status"], data["readiness_score"])
    return Response(
        content=svg,
        media_type="image/svg+xml",
        headers={"Cache-Control": "no-cache, max-age=0"},
    )

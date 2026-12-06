"""FastAPI Endpoints for TryLo Shadow-Twin Behavioral App Graph & Autonomous Bug Reproducer."""

import logging
import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user, require_role
from app.db.session import get_db
from app.models.campaign import Campaign
from app.models.feedback import (
    FEEDBACK_STATUS_RESOLVED,
    FeedbackStatusHistory,
    FeedbackSubmission,
)
from app.models.shadow_twin import ShadowBugReproduction, ShadowTwinGraph
from app.models.startup import Startup
from app.models.task_progress import CampaignTaskProgress
from app.models.user import User
from app.schemas.shadow_twin import (
    FixVerifyRequest,
    FixVerifyResponse,
    ShadowBugReproductionResponse,
    ShadowBugReproductionStatusResponse,
    ShadowReproduceRequest,
    ShadowTwinCrawlRequest,
    ShadowTwinGraphResponse,
)
from app.services.shadow_twin_engine import (
    execute_fix_verification,
    execute_shadow_bug_reproduction,
    generate_shadow_twin_graph,
    validate_crawl_target_url,
)

logger = logging.getLogger("trylo.shadow_twin")

router = APIRouter(tags=["Shadow-Twin QA Swarm"])


def _get_owned_campaign_for_shadow(
    campaign_id: uuid.UUID,
    user_id: uuid.UUID,
    db: Session,
) -> Campaign:
    campaign = db.scalar(
        select(Campaign)
        .options(joinedload(Campaign.startup))
        .join(Startup, Campaign.startup_id == Startup.id)
        .where(
            Campaign.id == campaign_id,
            Startup.owner_id == user_id,
        )
    )
    if campaign is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Campaign not found.",
        )
    return campaign


def _get_owned_feedback_for_shadow(
    feedback_id: uuid.UUID,
    user_id: uuid.UUID,
    db: Session,
) -> FeedbackSubmission:
    submission = db.scalar(
        select(FeedbackSubmission)
        .options(joinedload(FeedbackSubmission.campaign))
        .join(Campaign, FeedbackSubmission.campaign_id == Campaign.id)
        .join(Startup, Campaign.startup_id == Startup.id)
        .where(
            FeedbackSubmission.id == feedback_id,
            Startup.owner_id == user_id,
        )
    )
    if submission is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Feedback submission not found.",
        )
    return submission


@router.get(
    "/api/founder/campaigns/{campaign_id}/shadow-twin",
    response_model=ShadowTwinGraphResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(require_role(["founder"]))],
    summary="Get the Shadow-Twin Behavioral App Graph for an owned campaign",
)
def get_campaign_shadow_twin(
    campaign_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ShadowTwinGraphResponse:
    """Return existing Shadow-Twin graph or synthesize initial graph from campaign tasks and human telemetry."""
    campaign = _get_owned_campaign_for_shadow(campaign_id, current_user.id, db)

    existing = db.scalar(
        select(ShadowTwinGraph).where(ShadowTwinGraph.campaign_id == campaign.id)
    )
    if existing is not None:
        return existing

    progress_records = list(
        db.scalars(select(CampaignTaskProgress).where(CampaignTaskProgress.campaign_id == campaign.id)).all()
    )
    feedbacks = list(
        db.scalars(select(FeedbackSubmission).where(FeedbackSubmission.campaign_id == campaign.id)).all()
    )

    safe_url: str | None = None
    if campaign.product_url:
        try:
            safe_url = validate_crawl_target_url(campaign.product_url)
        except ValueError:
            safe_url = None

    graph_data = generate_shadow_twin_graph(
        campaign=campaign,
        target_url=safe_url,
        progress_records=progress_records,
        feedbacks=feedbacks,
        swarm_intensity="quick",
        run_live_crawl=False,
    )

    graph = ShadowTwinGraph(
        campaign_id=campaign.id,
        target_url=graph_data["target_url"],
        crawl_mode=graph_data["crawl_mode"],
        status=graph_data["status"],
        nodes=graph_data["nodes"],
        edges=graph_data["edges"],
        coverage_metrics=graph_data["coverage_metrics"],
        swarm_logs=graph_data["swarm_logs"],
        last_crawled_at=graph_data["last_crawled_at"],
    )
    db.add(graph)
    db.commit()
    db.refresh(graph)
    return graph


@router.post(
    "/api/founder/campaigns/{campaign_id}/shadow-twin/crawl",
    response_model=ShadowTwinGraphResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(require_role(["founder"]))],
    summary="Launch Autonomous Chaos Swarm crawl and fuse with human tester telemetry",
)
def run_campaign_shadow_twin_crawl(
    campaign_id: uuid.UUID,
    payload: ShadowTwinCrawlRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ShadowTwinGraphResponse:
    """Validate target URL against SSRF, execute live DOM SimHash BFS crawl, and fuse human progress."""
    campaign = _get_owned_campaign_for_shadow(campaign_id, current_user.id, db)

    candidate_url = (payload.target_url or campaign.product_url or "").strip()
    if candidate_url:
        try:
            validate_crawl_target_url(candidate_url)
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(exc),
            )

    progress_records = list(
        db.scalars(select(CampaignTaskProgress).where(CampaignTaskProgress.campaign_id == campaign.id)).all()
    )
    feedbacks = list(
        db.scalars(select(FeedbackSubmission).where(FeedbackSubmission.campaign_id == campaign.id)).all()
    )

    graph_data = generate_shadow_twin_graph(
        campaign=campaign,
        target_url=candidate_url or None,
        progress_records=progress_records,
        feedbacks=feedbacks,
        swarm_intensity=payload.swarm_intensity,
        run_live_crawl=True,
    )

    existing = db.scalar(
        select(ShadowTwinGraph).where(ShadowTwinGraph.campaign_id == campaign.id)
    )
    if existing is None:
        existing = ShadowTwinGraph(campaign_id=campaign.id)
        db.add(existing)

    existing.target_url = graph_data["target_url"]
    existing.crawl_mode = graph_data["crawl_mode"]
    existing.status = graph_data["status"]
    existing.nodes = graph_data["nodes"]
    existing.edges = graph_data["edges"]
    existing.coverage_metrics = graph_data["coverage_metrics"]
    existing.swarm_logs = graph_data["swarm_logs"]
    existing.last_crawled_at = graph_data["last_crawled_at"]

    db.commit()
    db.refresh(existing)

    logger.info(
        "Founder %s ran Shadow-Twin Swarm on campaign %s: %d states mapped (coverage=%.1f%%)",
        current_user.id,
        campaign.id,
        len(existing.nodes),
        existing.coverage_metrics.get("overall_coverage_pct", 0.0),
    )
    return existing


@router.get(
    "/api/founder/feedback/{feedback_id}/shadow-reproduce",
    response_model=ShadowBugReproductionStatusResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(require_role(["founder"]))],
    summary="Get latest Shadow-Twin sandbox bug reproduction report for a feedback submission",
)
def get_feedback_shadow_reproduction(
    feedback_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ShadowBugReproductionStatusResponse:
    submission = _get_owned_feedback_for_shadow(feedback_id, current_user.id, db)

    repro = db.scalar(
        select(ShadowBugReproduction)
        .where(ShadowBugReproduction.feedback_id == submission.id)
        .order_by(ShadowBugReproduction.created_at.desc())
    )
    return ShadowBugReproductionStatusResponse(
        has_reproduction=repro is not None,
        reproduction=repro,
    )


@router.post(
    "/api/founder/feedback/{feedback_id}/shadow-reproduce",
    response_model=ShadowBugReproductionResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_role(["founder"]))],
    summary="Deterministically reproduce a human bug report in the Shadow-Twin sandbox",
)
def run_feedback_shadow_reproduction(
    feedback_id: uuid.UUID,
    payload: ShadowReproduceRequest = ShadowReproduceRequest(),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ShadowBugReproductionResponse:
    submission = _get_owned_feedback_for_shadow(feedback_id, current_user.id, db)
    campaign = submission.campaign

    if payload.target_url:
        try:
            validate_crawl_target_url(payload.target_url)
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(exc),
            )

    graph = db.scalar(
        select(ShadowTwinGraph).where(ShadowTwinGraph.campaign_id == campaign.id)
    )
    graph_nodes = graph.nodes if graph else []

    safe_campaign_url = payload.target_url
    if not safe_campaign_url and campaign.product_url:
        try:
            safe_campaign_url = validate_crawl_target_url(campaign.product_url)
        except ValueError:
            safe_campaign_url = None

    repro_data = execute_shadow_bug_reproduction(
        feedback=submission,
        campaign=campaign,
        graph_nodes=graph_nodes,
        target_url_override=safe_campaign_url,
    )

    repro = ShadowBugReproduction(
        feedback_id=submission.id,
        campaign_id=campaign.id,
        target_url=repro_data["target_url"],
        repro_status=repro_data["repro_status"],
        reproducible=repro_data["reproducible"],
        confidence_score=repro_data["confidence_score"],
        execution_mode=repro_data["execution_mode"],
        duration_ms=repro_data["duration_ms"],
        matched_node_id=repro_data["matched_node_id"],
        step_trace=repro_data["step_trace"],
        console_errors_captured=repro_data["console_errors_captured"],
        network_failures_captured=repro_data["network_failures_captured"],
        root_cause_hypothesis=repro_data["root_cause_hypothesis"],
        escrow_recommendation=repro_data["escrow_recommendation"],
    )
    db.add(repro)
    db.commit()
    db.refresh(repro)

    logger.info(
        "Founder %s executed Shadow-Twin repro for feedback %s: status=%s confidence=%d",
        current_user.id,
        submission.id,
        repro.repro_status,
        repro.confidence_score,
    )
    return repro


@router.post(
    "/api/founder/feedback/{feedback_id}/verify-fix",
    response_model=FixVerifyResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(require_role(["founder"]))],
    summary="Verify whether a bug fix passes automated staging or sandbox checks",
)
def verify_feedback_fix(
    feedback_id: uuid.UUID,
    payload: FixVerifyRequest = FixVerifyRequest(),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FixVerifyResponse:
    submission = _get_owned_feedback_for_shadow(feedback_id, current_user.id, db)
    campaign = submission.campaign

    if payload.target_url:
        try:
            validate_crawl_target_url(payload.target_url)
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(exc),
            )

    graph = db.scalar(
        select(ShadowTwinGraph).where(ShadowTwinGraph.campaign_id == campaign.id)
    )
    graph_nodes = graph.nodes if graph else []

    safe_campaign_url = payload.target_url
    if not safe_campaign_url and campaign.product_url:
        try:
            safe_campaign_url = validate_crawl_target_url(campaign.product_url)
        except ValueError:
            safe_campaign_url = None

    verify_data = execute_fix_verification(
        feedback=submission,
        campaign=campaign,
        graph_nodes=graph_nodes,
        target_url_override=safe_campaign_url,
    )

    status_updated = False
    if (
        payload.mark_resolved_on_pass
        and verify_data["verified_fixed"]
        and submission.status != FEEDBACK_STATUS_RESOLVED
    ):
        old_status = submission.status
        submission.status = FEEDBACK_STATUS_RESOLVED
        submission.updated_at = datetime.now(timezone.utc)
        db.add(
            FeedbackStatusHistory(
                feedback_id=submission.id,
                actor_id=current_user.id,
                previous_status=old_status,
                new_status=FEEDBACK_STATUS_RESOLVED,
                reason=f"Automated Fix-Verify passed ({verify_data['engine_mode']}).",
            )
        )
        db.commit()
        db.refresh(submission)
        status_updated = True

    return FixVerifyResponse(
        **verify_data,
        feedback_status=submission.status,
        status_updated=status_updated,
    )

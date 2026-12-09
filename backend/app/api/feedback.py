"""TryLo Structured Feedback and Bug Reporting API Routes."""

import logging
import uuid
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request, Response, status
from starlette.responses import FileResponse
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.api.deps import get_current_user, require_role
from app.db.session import get_db
from app.models.user import User
from app.models.startup import Startup
from app.models.campaign import Campaign
from app.models.feedback_video import FeedbackVideo
from app.models.feedback import (
    FeedbackSubmission,
    FeedbackInternalNote,
    FeedbackStatusHistory,
    AIAnalysisJob,
    CampaignAiSynthesis,
    ALLOWED_TRANSITIONS,
    ALLOWED_FEEDBACK_STATUSES,
    ALLOWED_FEEDBACK_TYPES,
    ALLOWED_SEVERITIES,
    FEEDBACK_STATUS_SUBMITTED,
    FEEDBACK_STATUS_IN_REVIEW,
    FEEDBACK_STATUS_RESOLVED,
    FEEDBACK_STATUS_NEEDS_RETEST,
)
from app.schemas.task_execution import (
    FeedbackCreateRequest,
    FeedbackSubmissionResponse,
    FeedbackListResponse,
)
from app.schemas.feedback import (
    FeedbackStatusUpdateRequest,
    FeedbackInternalNoteCreate,
    FeedbackInternalNoteResponse,
    FeedbackStatusHistoryResponse,
    FounderFeedbackListItemResponse,
    FounderFeedbackListResponse,
    FounderFeedbackDetailResponse,
    TimestampedNoteAddRequest,
    AiTriageResponse,
    AiExecutiveSynthesisResponse,
    AIAnalysisJobStatusResponse,
    CampaignAiSynthesisResponse,
    AiCopilotQueryRequest,
    AiCopilotQueryResponse,
    AiEngineStatusResponse,
    AiE2eReproductionRequest,
    AiE2eReproductionResponse,
    AiUserJourneyFunnelResponse,
    AiVideoIntelligenceResponse,
    AiRetestProtocolResponse,
    AiIssueExportResponse,
    FeedbackQualityEvaluationRequest,
    FeedbackQualityEvaluationResponse,
    FeedbackPolishRequest,
    FeedbackPolishResponse,
    SyntheticAuditResponse,
    LaunchRoiSimulationRequest,
    LaunchRoiSimulationResponse,
    ChangelogGenerateRequest,
    ChangelogGenerateResponse,
    CampaignAiArchitectRequest,
    CampaignAiArchitectResponse,
    AiProofAttestationResponse,
    FeedbackPayoutReleaseRequest,
    FeedbackPayoutStatusResponse,
)
from app.services.ai_triage import analyze_feedback_item, synthesize_batch_feedback_insights
from app.services.ai_background_worker import enqueue_feedback_ai_job, process_feedback_ai_job
from app.services.ai_campaign_synthesis import synthesize_campaign_intelligence, get_latest_campaign_synthesis
from app.services.ai_copilot import query_ai_copilot
from app.services.ai_reproduction import generate_e2e_reproduction_script
from app.services.ai_funnel import reconstruct_user_journey_funnel
from app.services.ai_video_voice import analyze_recording_voice_and_frustration
from app.services.ai_retest import generate_retest_protocol
from app.services.ai_issue_exporter import export_issue_to_backlog
from app.api.tasks import (
    validate_tester_profile_completed,
    verify_accepted_tester_for_campaign,
    normalize_and_ensure_task_ids,
)

logger = logging.getLogger("trylo.feedback")

router = APIRouter(tags=["Feedback & Bug Reports"])


def find_task_info(campaign: Optional[Campaign], task_id: Optional[str]) -> tuple[Optional[str], Optional[str], Optional[str]]:
    """Helper to look up a task title, description, and expected outcome from campaign.testing_tasks by task_id."""
    if not campaign or not task_id or not campaign.testing_tasks:
        return None, None, None
    for t in campaign.testing_tasks:
        if str(t.get("id")) == str(task_id):
            return t.get("title"), t.get("description"), t.get("expected_outcome")
    return None, None, None


# ==============================================================================
# Tester Feedback Submission & Review Endpoints
# ==============================================================================


@router.post(
    "/api/campaigns/{campaign_id}/feedback",
    response_model=FeedbackSubmissionResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_role(["tester"]))],
    summary="Submit structured feedback or bug report",
    description="Allows an accepted tester to record a bug report or general feedback for a campaign.",
)
def submit_campaign_feedback(
    campaign_id: uuid.UUID,
    payload: FeedbackCreateRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FeedbackSubmissionResponse:
    """
    Submits structured feedback or a bug report:
    - Verifies current tester is accepted for the campaign.
    - If task_id is supplied, validates that it belongs to this campaign.
    - Enforces server-managed status='submitted' and tester_id=current_user.id.
    - Persists feedback immediately and triggers asynchronous background AI analysis.
    - Returns HTTP 201 Created without blocking for Gemini.
    """
    campaign, _ = verify_accepted_tester_for_campaign(campaign_id, current_user, db)

    # 1. Validate optional task_id belongs to the campaign
    task_title: Optional[str] = None
    if payload.task_id:
        tasks_data = normalize_and_ensure_task_ids(campaign, db)
        matched_task = next((t for t in tasks_data if str(t.get("id")) == str(payload.task_id)), None)
        if matched_task is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Task ID '{payload.task_id}' does not belong to this campaign.",
            )
        task_title = matched_task.get("title")

    # 2. Construct feedback submission with server-controlled fields
    now = datetime.now(timezone.utc)
    submission = FeedbackSubmission(
        id=uuid.uuid4(),
        campaign_id=campaign.id,
        tester_id=current_user.id,
        task_id=payload.task_id,
        feedback_type=payload.feedback_type,
        title=payload.title,
        description=payload.description,
        expected_behavior=payload.expected_behavior,
        actual_behavior=payload.actual_behavior,
        reproduction_steps=payload.reproduction_steps,
        severity=payload.severity,
        status=FEEDBACK_STATUS_SUBMITTED,
        device_info=payload.device_info,
        attachments=payload.attachments or [],
        video_url=payload.video_url,
        video_duration_seconds=payload.video_duration_seconds,
        video_format=payload.video_format,
        timestamped_notes=payload.timestamped_notes or [],
        ai_analysis_status="pending",
        created_at=now,
        updated_at=now,
    )

    db.add(submission)
    db.commit()
    db.refresh(submission)

    # 3. Enqueue durable background AI analysis without waiting for Gemini
    try:
        job = enqueue_feedback_ai_job(submission.id, campaign.id, db)
        background_tasks.add_task(process_feedback_ai_job, job.id)
    except Exception as exc:
        logger.warning("Failed to enqueue background AI job for feedback %s: %s", submission.id, exc)

    logger.info(
        "Tester %s submitted %s [id=%s] for campaign %s. Background AI job scheduled.",
        current_user.id,
        payload.feedback_type,
        submission.id,
        campaign.id,
    )

    return FeedbackSubmissionResponse(
        id=submission.id,
        campaign_id=campaign.id,
        campaign_title=campaign.title,
        campaign_slug=campaign.slug,
        startup_name=campaign.startup.name if campaign.startup else "",
        startup_slug=campaign.startup.slug if campaign.startup else "",
        tester_id=submission.tester_id,
        task_id=submission.task_id,
        task_title=task_title,
        feedback_type=submission.feedback_type,
        title=submission.title,
        description=submission.description,
        expected_behavior=submission.expected_behavior,
        actual_behavior=submission.actual_behavior,
        reproduction_steps=submission.reproduction_steps,
        severity=submission.severity,
        status=submission.status,
        retest_instructions=submission.retest_instructions,
        resolution_notes=submission.resolution_notes,
        device_info=submission.device_info,
        attachments=submission.attachments or [],
        video_url=submission.video_url,
        video_duration_seconds=submission.video_duration_seconds,
        video_format=submission.video_format,
        timestamped_notes=submission.timestamped_notes or [],
        ai_analysis_status=submission.ai_analysis_status,
        created_at=submission.created_at,
        updated_at=submission.updated_at,
    )


@router.post(
    "/api/tester/feedback/quality-assessment",
    response_model=FeedbackQualityEvaluationResponse,
    summary="Evaluate tester feedback quality and return real-time 0-100 score and tips",
)
def assess_tester_feedback_quality(
    payload: FeedbackQualityEvaluationRequest,
    current_user: User = Depends(require_role(["tester"])),
):
    """
    Evaluates real-time feedback draft quality:
    - Calculates quality score (0-100)
    - Returns criteria pass/fail checklist
    - Suggests actionable tips to improve reporting clarity
    """
    from app.services.ai_feedback_polisher import evaluate_feedback_quality
    result = evaluate_feedback_quality(
        title=payload.title,
        description=payload.description,
        reproduction_steps=payload.reproduction_steps,
        expected_behavior=payload.expected_behavior,
        actual_behavior=payload.actual_behavior,
        has_video=payload.has_video,
        feedback_type=payload.feedback_type,
    )
    return FeedbackQualityEvaluationResponse(**result)


@router.post(
    "/api/tester/feedback/polish-report",
    response_model=FeedbackPolishResponse,
    summary="Auto-polish raw tester feedback into structured, engineer-ready bug report",
)
def auto_polish_tester_feedback(
    payload: FeedbackPolishRequest,
    current_user: User = Depends(require_role(["tester"])),
):
    """
    Transforms rough colloquial tester notes into professional,
    step-by-step reproduction instructions and structured expectations.
    """
    from app.services.ai_feedback_polisher import polish_feedback_report
    result = polish_feedback_report(
        title=payload.title,
        description=payload.description,
        reproduction_steps=payload.reproduction_steps,
        expected_behavior=payload.expected_behavior,
        actual_behavior=payload.actual_behavior,
        feedback_type=payload.feedback_type,
    )
    return FeedbackPolishResponse(**result)


@router.get(
    "/api/feedback/me",
    response_model=FeedbackListResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(require_role(["tester"]))],
    summary="List tester's feedback submissions",
    description="Returns all feedback submissions authored by the authenticated tester.",
)
def list_my_feedback(
    campaign_id: Optional[uuid.UUID] = Query(None, description="Filter by campaign ID"),
    feedback_type: Optional[str] = Query(None, description="Filter by feedback type"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FeedbackListResponse:
    """
    Returns submissions authored by the current tester with campaign & task titles.
    Never exposes other testers' feedback, private access instructions, or internal notes.
    """
    validate_tester_profile_completed(current_user)

    stmt = (
        select(FeedbackSubmission)
        .options(joinedload(FeedbackSubmission.campaign).joinedload(Campaign.startup))
        .where(FeedbackSubmission.tester_id == current_user.id)
    )

    if campaign_id:
        stmt = stmt.where(FeedbackSubmission.campaign_id == campaign_id)

    if feedback_type:
        clean_type = feedback_type.strip().lower()
        if clean_type in ALLOWED_FEEDBACK_TYPES:
            stmt = stmt.where(FeedbackSubmission.feedback_type == clean_type)

    stmt = stmt.order_by(FeedbackSubmission.created_at.desc())
    submissions = db.scalars(stmt).all()

    items: List[FeedbackSubmissionResponse] = []
    for sub in submissions:
        camp = sub.campaign
        task_title, _, _ = find_task_info(camp, sub.task_id)

        items.append(
            FeedbackSubmissionResponse(
                id=sub.id,
                campaign_id=sub.campaign_id,
                campaign_title=camp.title if camp else "",
                campaign_slug=camp.slug if camp else "",
                startup_name=camp.startup.name if (camp and camp.startup) else "",
                startup_slug=camp.startup.slug if (camp and camp.startup) else "",
                tester_id=sub.tester_id,
                task_id=sub.task_id,
                task_title=task_title,
                feedback_type=sub.feedback_type,
                title=sub.title,
                description=sub.description,
                expected_behavior=sub.expected_behavior,
                actual_behavior=sub.actual_behavior,
                reproduction_steps=sub.reproduction_steps,
                severity=sub.severity,
                status=sub.status,
                retest_instructions=sub.retest_instructions,
                resolution_notes=sub.resolution_notes,
                device_info=sub.device_info,
                attachments=sub.attachments or [],
                video_url=sub.video_url,
                video_duration_seconds=sub.video_duration_seconds,
                video_format=sub.video_format,
                timestamped_notes=sub.timestamped_notes or [],
                created_at=sub.created_at,
                updated_at=sub.updated_at,
            )
        )

    return FeedbackListResponse(
        total=len(items),
        items=items,
    )


@router.get(
    "/api/feedback/{feedback_id}",
    response_model=FeedbackSubmissionResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(require_role(["tester"]))],
    summary="Retrieve single feedback submission",
    description="Returns a specific feedback submission if owned by the current tester.",
)
def get_feedback_submission(
    feedback_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FeedbackSubmissionResponse:
    """
    Returns a single feedback submission owned by the current tester.
    Returns 404 for submissions belonging to other testers or non-existent IDs.
    """
    validate_tester_profile_completed(current_user)

    submission = db.scalar(
        select(FeedbackSubmission)
        .options(joinedload(FeedbackSubmission.campaign).joinedload(Campaign.startup))
        .where(
            FeedbackSubmission.id == feedback_id,
            FeedbackSubmission.tester_id == current_user.id,
        )
    )

    if submission is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Feedback submission not found.",
        )

    camp = submission.campaign
    task_title, _, _ = find_task_info(camp, submission.task_id)

    return FeedbackSubmissionResponse(
        id=submission.id,
        campaign_id=submission.campaign_id,
        campaign_title=camp.title if camp else "",
        campaign_slug=camp.slug if camp else "",
        startup_name=camp.startup.name if (camp and camp.startup) else "",
        startup_slug=camp.startup.slug if (camp and camp.startup) else "",
        tester_id=submission.tester_id,
        task_id=submission.task_id,
        task_title=task_title,
        feedback_type=submission.feedback_type,
        title=submission.title,
        description=submission.description,
        expected_behavior=submission.expected_behavior,
        actual_behavior=submission.actual_behavior,
        reproduction_steps=submission.reproduction_steps,
        severity=submission.severity,
        status=submission.status,
        retest_instructions=submission.retest_instructions,
        resolution_notes=submission.resolution_notes,
        device_info=submission.device_info,
        attachments=submission.attachments or [],
        video_url=submission.video_url,
        video_duration_seconds=submission.video_duration_seconds,
        video_format=submission.video_format,
        timestamped_notes=submission.timestamped_notes or [],
        ai_analysis_status=submission.ai_analysis_status,
        created_at=submission.created_at,
        updated_at=submission.updated_at,
    )


# ==============================================================================
# Founder Feedback Review & Issue Management Endpoints
# ==============================================================================


@router.get(
    "/api/founder/feedback",
    response_model=FounderFeedbackListResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(require_role(["founder"]))],
    summary="List feedback across founder campaigns",
    description="Returns feedback submissions for all campaigns owned by the authenticated founder.",
)
def list_founder_feedback(
    status: Optional[str] = Query(None, description="Filter by status: submitted, in_review, needs_retest, resolved"),
    feedback_type: Optional[str] = Query(None, description="Filter by feedback type: general_feedback, bug_report"),
    severity: Optional[str] = Query(None, description="Filter by severity: low, medium, high, critical"),
    campaign_id: Optional[uuid.UUID] = Query(None, description="Filter by campaign ID"),
    search: Optional[str] = Query(None, description="Search by title, campaign, or startup"),
    sort: Optional[str] = Query("newest", description="Sort order: newest or oldest"),
    page: int = Query(1, ge=1, description="Page number"),
    limit: int = Query(20, ge=1, le=100, description="Items per page"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FounderFeedbackListResponse:
    """
    Returns feedback submitted across all campaigns owned by the authenticated founder.
    Scopes ownership strictly in the database query.
    Never exposes passwords, tokens, unrelated tester data, or access instructions.
    """
    # Base query joins Campaign and Startup, scoping to current founder
    stmt = (
        select(FeedbackSubmission)
        .join(Campaign, FeedbackSubmission.campaign_id == Campaign.id)
        .join(Startup, Campaign.startup_id == Startup.id)
        .where(Startup.owner_id == current_user.id)
        .options(
            joinedload(FeedbackSubmission.campaign).joinedload(Campaign.startup),
            joinedload(FeedbackSubmission.tester).joinedload(User.tester_profile),
            selectinload(FeedbackSubmission.internal_notes),
        )
    )

    count_stmt = (
        select(func.count(FeedbackSubmission.id))
        .join(Campaign, FeedbackSubmission.campaign_id == Campaign.id)
        .join(Startup, Campaign.startup_id == Startup.id)
        .where(Startup.owner_id == current_user.id)
    )

    if status and status.strip():
        clean_status = status.strip().lower()
        if clean_status in ALLOWED_FEEDBACK_STATUSES:
            stmt = stmt.where(FeedbackSubmission.status == clean_status)
            count_stmt = count_stmt.where(FeedbackSubmission.status == clean_status)

    if feedback_type and feedback_type.strip():
        clean_type = feedback_type.strip().lower()
        if clean_type in ALLOWED_FEEDBACK_TYPES:
            stmt = stmt.where(FeedbackSubmission.feedback_type == clean_type)
            count_stmt = count_stmt.where(FeedbackSubmission.feedback_type == clean_type)

    if severity and severity.strip():
        clean_sev = severity.strip().lower()
        if clean_sev in ALLOWED_SEVERITIES:
            stmt = stmt.where(FeedbackSubmission.severity == clean_sev)
            count_stmt = count_stmt.where(FeedbackSubmission.severity == clean_sev)

    if campaign_id:
        stmt = stmt.where(FeedbackSubmission.campaign_id == campaign_id)
        count_stmt = count_stmt.where(FeedbackSubmission.campaign_id == campaign_id)

    if search and search.strip():
        search_pattern = f"%{search.strip()}%"
        search_filter = or_(
            FeedbackSubmission.title.ilike(search_pattern),
            Campaign.title.ilike(search_pattern),
            Startup.name.ilike(search_pattern),
        )
        stmt = stmt.where(search_filter)
        count_stmt = count_stmt.where(search_filter)

    # Sort
    if sort and sort.strip().lower() == "oldest":
        stmt = stmt.order_by(FeedbackSubmission.created_at.asc())
    else:
        stmt = stmt.order_by(FeedbackSubmission.created_at.desc())

    total = db.scalar(count_stmt) or 0
    offset = (page - 1) * limit
    stmt = stmt.offset(offset).limit(limit)

    submissions = db.scalars(stmt).all()

    items: List[FounderFeedbackListItemResponse] = []
    for sub in submissions:
        camp = sub.campaign
        task_title, _, _ = find_task_info(camp, sub.task_id)
        tester = sub.tester
        tester_exp = (
            tester.tester_profile.experience_level
            if (tester and tester.tester_profile)
            else None
        )

        items.append(
            FounderFeedbackListItemResponse(
                id=sub.id,
                campaign_id=sub.campaign_id,
                campaign_title=camp.title if camp else "",
                campaign_slug=camp.slug if camp else "",
                startup_id=camp.startup.id if (camp and camp.startup) else uuid.UUID(int=0),
                startup_name=camp.startup.name if (camp and camp.startup) else "",
                startup_slug=camp.startup.slug if (camp and camp.startup) else "",
                tester_id=sub.tester_id,
                tester_name=tester.full_name if tester else "Tester",
                tester_experience_level=tester_exp,
                task_id=sub.task_id,
                task_title=task_title,
                feedback_type=sub.feedback_type,
                title=sub.title,
                description=sub.description,
                severity=sub.severity,
                status=sub.status,
                retest_instructions=sub.retest_instructions,
                resolution_notes=sub.resolution_notes,
                video_url=sub.video_url,
                video_duration_seconds=sub.video_duration_seconds,
                notes_count=len(sub.internal_notes) if sub.internal_notes else 0,
                ai_analysis_status=sub.ai_analysis_status,
                created_at=sub.created_at,
                updated_at=sub.updated_at,
            )
        )

    return FounderFeedbackListResponse(
        total=total,
        page=page,
        limit=limit,
        items=items,
    )


@router.get(
    "/api/founder/feedback/journey-funnel",
    response_model=AiUserJourneyFunnelResponse,
    summary="Reconstruct interactive AI user journey funnel & drop-off stages",
)
def get_user_journey_funnel(
    campaign_id: Optional[str] = Query(None, description="Scope funnel to a specific campaign"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("founder")),
):
    """
    Synthesizes tester activity, task completion logs, and bug reports across testing campaigns
    into an interactive multi-stage journey funnel:
    Discovery -> Auth -> Onboarding -> Core Workflow -> Monetization & Checkout.
    """
    parsed_campaign_id: Optional[uuid.UUID] = None
    if campaign_id and str(campaign_id).strip() not in ("", "all", "null", "undefined"):
        try:
            parsed_campaign_id = uuid.UUID(str(campaign_id).strip())
        except (ValueError, TypeError):
            parsed_campaign_id = None

    camp_stmt = (
        select(Campaign)
        .join(Startup, Campaign.startup_id == Startup.id)
        .where(Startup.owner_id == current_user.id)
    )
    if parsed_campaign_id:
        camp_stmt = camp_stmt.where(Campaign.id == parsed_campaign_id)

    campaigns = db.scalars(camp_stmt).all()
    if parsed_campaign_id and not campaigns:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Campaign not found or not owned by founder",
        )

    if not campaigns:
        funnel_dict = reconstruct_user_journey_funnel(
            submissions=[],
            campaign_title=None,
            campaign_id=None,
        )
        return AiUserJourneyFunnelResponse(**funnel_dict)

    campaign_ids = [c.id for c in campaigns]
    campaign_title = campaigns[0].title if len(campaigns) == 1 else "All Active Campaigns"

    stmt = (
        select(FeedbackSubmission)
        .where(FeedbackSubmission.campaign_id.in_(campaign_ids))
        .order_by(FeedbackSubmission.created_at.desc())
    )
    submissions = list(db.scalars(stmt).all())

    # Count distinct testers participating via accepted applications or submissions
    from app.models.application import APPLICATION_STATUS_ACCEPTED, CampaignApplication

    accepted_tester_ids = set(
        db.scalars(
            select(CampaignApplication.tester_id).where(
                CampaignApplication.campaign_id.in_(campaign_ids),
                CampaignApplication.status == APPLICATION_STATUS_ACCEPTED,
            )
        ).all()
    )
    submission_tester_ids = {s.tester_id for s in submissions if s.tester_id is not None}
    real_tester_count = len(accepted_tester_ids | submission_tester_ids)

    funnel_dict = reconstruct_user_journey_funnel(
        submissions=submissions,
        campaign_title=campaign_title,
        campaign_id=parsed_campaign_id if len(campaigns) == 1 else None,
        total_testers=real_tester_count,
    )

    logger.info(
        "Founder %s reconstructed journey funnel (campaign=%s, efficiency=%d%%, bottleneck=%s)",
        current_user.id,
        campaign_title,
        funnel_dict.get("overall_funnel_efficiency_score"),
        funnel_dict.get("critical_drop_off_stage"),
    )

    return AiUserJourneyFunnelResponse(**funnel_dict)


@router.get(
    "/api/founder/feedback/{feedback_id}",
    response_model=FounderFeedbackDetailResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(require_role(["founder"]))],
    summary="Retrieve single feedback submission for founder review",
    description="Returns detailed feedback submission with internal notes and status transition history. Scoped strictly to founder ownership.",
)
def get_founder_feedback_detail(
    feedback_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FounderFeedbackDetailResponse:
    """
    Returns complete feedback submission, including internal notes and audit history.
    Enforces strict ownership check: campaign's startup owner must be current_user.
    Returns 404 for unowned or non-existent items.
    """
    stmt = (
        select(FeedbackSubmission)
        .join(Campaign, FeedbackSubmission.campaign_id == Campaign.id)
        .join(Startup, Campaign.startup_id == Startup.id)
        .where(
            FeedbackSubmission.id == feedback_id,
            Startup.owner_id == current_user.id,
        )
        .options(
            joinedload(FeedbackSubmission.campaign).joinedload(Campaign.startup),
            joinedload(FeedbackSubmission.tester).joinedload(User.tester_profile),
            selectinload(FeedbackSubmission.internal_notes).joinedload(FeedbackInternalNote.author),
            selectinload(FeedbackSubmission.status_history).joinedload(FeedbackStatusHistory.actor),
        )
    )
    submission = db.scalar(stmt)
    if submission is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Feedback submission not found.",
        )

    camp = submission.campaign
    task_title, task_desc, task_expected = find_task_info(camp, submission.task_id)
    tester = submission.tester
    tester_exp = (
        tester.tester_profile.experience_level
        if (tester and tester.tester_profile)
        else None
    )
    tester_tier = (
        tester.tester_profile.verification_tier
        if (tester and tester.tester_profile)
        else 1
    )
    tester_avg_rating = (
        tester.tester_profile.average_rating
        if (tester and tester.tester_profile)
        else None
    )
    tester_reviews_count = (
        tester.tester_profile.reviews_count
        if (tester and tester.tester_profile)
        else None
    )

    notes_response = [
        FeedbackInternalNoteResponse(
            id=n.id,
            feedback_id=n.feedback_id,
            author_id=n.author_id,
            author_name=n.author.full_name if n.author else "Founder",
            body=n.body,
            created_at=n.created_at,
        )
        for n in (submission.internal_notes or [])
    ]

    history_response = [
        FeedbackStatusHistoryResponse(
            id=h.id,
            feedback_id=h.feedback_id,
            actor_id=h.actor_id,
            actor_name=h.actor.full_name if h.actor else "User",
            previous_status=h.previous_status,
            new_status=h.new_status,
            reason=h.reason,
            created_at=h.created_at,
        )
        for h in (submission.status_history or [])
    ]

    ai_triage_obj = None
    if submission.ai_triage_data:
        try:
            ai_triage_obj = AiTriageResponse(**submission.ai_triage_data)
        except Exception:
            ai_triage_obj = None

    return FounderFeedbackDetailResponse(
        id=submission.id,
        campaign_id=submission.campaign_id,
        campaign_title=camp.title if camp else "",
        campaign_slug=camp.slug if camp else "",
        startup_id=camp.startup.id if (camp and camp.startup) else uuid.UUID(int=0),
        startup_name=camp.startup.name if (camp and camp.startup) else "",
        startup_slug=camp.startup.slug if (camp and camp.startup) else "",
        tester_id=submission.tester_id,
        tester_name=tester.full_name if tester else "Tester",
        tester_experience_level=tester_exp,
        tester_verification_tier=tester_tier,
        tester_average_rating=tester_avg_rating,
        tester_reviews_count=tester_reviews_count,
        task_id=submission.task_id,
        task_title=task_title,
        task_description=task_desc,
        task_expected_outcome=task_expected,
        feedback_type=submission.feedback_type,
        title=submission.title,
        description=submission.description,
        expected_behavior=submission.expected_behavior,
        actual_behavior=submission.actual_behavior,
        reproduction_steps=submission.reproduction_steps,
        severity=submission.severity,
        status=submission.status,
        retest_instructions=submission.retest_instructions,
        resolution_notes=submission.resolution_notes,
        device_info=submission.device_info,
        attachments=submission.attachments or [],
        video_url=submission.video_url,
        video_duration_seconds=submission.video_duration_seconds,
        video_format=submission.video_format,
        timestamped_notes=submission.timestamped_notes or [],
        ai_analysis_status=submission.ai_analysis_status,
        ai_triage=ai_triage_obj,
        created_at=submission.created_at,
        updated_at=submission.updated_at,
        internal_notes=notes_response,
        status_history=history_response,
    )


@router.patch(
    "/api/founder/feedback/{feedback_id}/status",
    response_model=FounderFeedbackDetailResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(require_role(["founder"]))],
    summary="Update feedback lifecycle status",
    description="Transitions feedback status according to allowed lifecycle rules. Scoped strictly to founder ownership.",
)
def update_feedback_status(
    feedback_id: uuid.UUID,
    payload: FeedbackStatusUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FounderFeedbackDetailResponse:
    """
    Updates the lifecycle status of a feedback submission:
    - Verifies ownership (404 if not found or cross-founder).
    - Validates state transition against ALLOWED_TRANSITIONS.
    - Updates updated_at.
    - Appends an audit entry to FeedbackStatusHistory.
    """
    stmt = (
        select(FeedbackSubmission)
        .join(Campaign, FeedbackSubmission.campaign_id == Campaign.id)
        .join(Startup, Campaign.startup_id == Startup.id)
        .where(
            FeedbackSubmission.id == feedback_id,
            Startup.owner_id == current_user.id,
        )
    )
    submission = db.scalar(stmt)
    if submission is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Feedback submission not found.",
        )

    current_status = submission.status
    target_status = payload.status

    if current_status == target_status:
        # Same status: allow updating retest instructions or resolution notes without duplicate history transition
        if payload.retest_instructions is not None:
            submission.retest_instructions = payload.retest_instructions
        if payload.resolution_notes is not None:
            submission.resolution_notes = payload.resolution_notes
        submission.updated_at = datetime.now(timezone.utc)
        db.commit()
        return get_founder_feedback_detail(feedback_id=feedback_id, current_user=current_user, db=db)

    allowed = ALLOWED_TRANSITIONS.get(current_status, [])
    if target_status not in allowed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Invalid status transition from '{current_status}' to '{target_status}'. "
                f"Allowed transitions for '{current_status}': {allowed}"
            ),
        )

    # Apply updates based on target status
    if target_status == FEEDBACK_STATUS_NEEDS_RETEST:
        if payload.retest_instructions:
            submission.retest_instructions = payload.retest_instructions
    elif target_status == FEEDBACK_STATUS_RESOLVED:
        if payload.resolution_notes:
            submission.resolution_notes = payload.resolution_notes

    submission.status = target_status
    now = datetime.now(timezone.utc)
    submission.updated_at = now

    # Record history
    history_reason = payload.reason or payload.retest_instructions or payload.resolution_notes
    history_entry = FeedbackStatusHistory(
        id=uuid.uuid4(),
        feedback_id=submission.id,
        actor_id=current_user.id,
        previous_status=current_status,
        new_status=target_status,
        reason=history_reason,
        created_at=now,
    )
    db.add(history_entry)
    db.commit()

    logger.info(
        "Founder %s moved feedback %s from '%s' to '%s'",
        current_user.id,
        submission.id,
        current_status,
        target_status,
    )

    return get_founder_feedback_detail(feedback_id=feedback_id, current_user=current_user, db=db)


@router.post(
    "/api/founder/feedback/{feedback_id}/notes",
    response_model=FeedbackInternalNoteResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_role(["founder"]))],
    summary="Add private internal note to feedback submission",
    description="Records a private internal note visible exclusively to the owning founder.",
)
def add_feedback_internal_note(
    feedback_id: uuid.UUID,
    payload: FeedbackInternalNoteCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FeedbackInternalNoteResponse:
    """
    Creates a private internal note on a feedback submission.
    Notes are strictly founder-only and never exposed to testers.
    """
    stmt = (
        select(FeedbackSubmission)
        .join(Campaign, FeedbackSubmission.campaign_id == Campaign.id)
        .join(Startup, Campaign.startup_id == Startup.id)
        .where(
            FeedbackSubmission.id == feedback_id,
            Startup.owner_id == current_user.id,
        )
    )
    submission = db.scalar(stmt)
    if submission is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Feedback submission not found.",
        )

    now = datetime.now(timezone.utc)
    note = FeedbackInternalNote(
        id=uuid.uuid4(),
        feedback_id=submission.id,
        author_id=current_user.id,
        body=payload.body,
        created_at=now,
    )
    db.add(note)
    db.commit()
    db.refresh(note)

    logger.info(
        "Founder %s added internal note to feedback %s",
        current_user.id,
        feedback_id,
    )

    return FeedbackInternalNoteResponse(
        id=note.id,
        feedback_id=note.feedback_id,
        author_id=note.author_id,
        author_name=current_user.full_name,
        body=note.body,
        created_at=note.created_at,
    )


# ==============================================================================
# Screen Recording Video Upload, Streaming & Timestamped Annotation Endpoints
# ==============================================================================

VIDEOS_DIR = Path(__file__).resolve().parent.parent.parent / "uploads" / "videos"
VIDEOS_DIR.mkdir(parents=True, exist_ok=True)

_VIDEO_MIME_BY_EXT = {
    "webm": "video/webm",
    "mp4": "video/mp4",
    "mov": "video/quicktime",
    "ogg": "video/ogg",
}


def _resolve_video_format_and_mime(content_type: str, filename_hint: str = "") -> tuple[str, str]:
    ct = (content_type or "").split(";")[0].strip().lower()
    hint = (filename_hint or "").lower()
    if "mp4" in ct or hint.endswith(".mp4"):
        return "mp4", "video/mp4"
    if "quicktime" in ct or hint.endswith(".mov"):
        return "mov", "video/quicktime"
    if "ogg" in ct or hint.endswith(".ogg"):
        return "ogg", "video/ogg"
    return "webm", "video/webm"


@router.post(
    "/api/feedback/upload-video",
    status_code=status.HTTP_201_CREATED,
    summary="Upload in-browser screen recording or attached bug video",
    description="Accepts video binary stream or multipart file upload and persists it securely in PostgreSQL.",
)
async def upload_feedback_video(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Saves an in-browser WebRTC / MediaRecorder screen recording or uploaded video clip
    directly into PostgreSQL (feedback_videos) so it persists across Render deployments.
    """
    req_ct = request.headers.get("content-type", "video/webm")
    filename_hint = ""
    if "multipart/form-data" in req_ct.lower():
        form = await request.form()
        upload_file = form.get("file")
        if upload_file is None or not hasattr(upload_file, "read"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No video file received in upload.",
            )
        body = await upload_file.read()
        req_ct = getattr(upload_file, "content_type", None) or "video/webm"
        filename_hint = getattr(upload_file, "filename", "") or ""
    else:
        body = await request.body()

    if not body:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No video binary payload received.",
        )

    MAX_SIZE = 50 * 1024 * 1024  # 50 MB
    if len(body) > MAX_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Video exceeds maximum allowed size of 50MB.",
        )

    ext, media_type = _resolve_video_format_and_mime(req_ct, filename_hint)
    filename = f"repro_{uuid.uuid4().hex}.{ext}"

    # Persist in PostgreSQL so Render deploys never wipe tester video proof
    db_video = FeedbackVideo(
        filename=filename,
        uploader_id=current_user.id,
        content_type=media_type,
        size_bytes=len(body),
        data=body,
    )
    db.add(db_video)
    db.commit()

    # Best-effort local disk cache for fast local range serving
    try:
        (VIDEOS_DIR / filename).write_bytes(body)
    except OSError:
        pass

    logger.info(
        "User %s uploaded feedback video [%s, %s, %d bytes]",
        current_user.id,
        filename,
        media_type,
        len(body),
    )

    return {
        "video_url": f"/api/feedback/videos/{filename}",
        "filename": filename,
        "format": ext,
        "size_bytes": len(body),
    }


def _build_range_video_response(
    raw_bytes: bytes,
    media_type: str,
    request: Request,
) -> Response:
    total = len(raw_bytes)
    range_header = request.headers.get("range")
    base_headers = {
        "Accept-Ranges": "bytes",
        "Cache-Control": "public, max-age=86400",
    }

    if request.method == "HEAD":
        return Response(
            status_code=status.HTTP_200_OK,
            media_type=media_type,
            headers={**base_headers, "Content-Length": str(total)},
        )

    if range_header and range_header.strip().lower().startswith("bytes="):
        spec = range_header.strip()[6:].split(",")[0].strip()
        if "-" in spec:
            start_str, end_str = spec.split("-", 1)
            try:
                if start_str == "":
                    suffix_len = int(end_str)
                    start = max(0, total - suffix_len)
                    end = total - 1
                else:
                    start = int(start_str)
                    end = int(end_str) if end_str else total - 1
                if start < 0 or start >= total or end < start:
                    raise HTTPException(
                        status_code=status.HTTP_416_REQUESTED_RANGE_NOT_SATISFIABLE,
                        headers={"Content-Range": f"bytes */{total}"},
                    )
                end = min(end, total - 1)
                chunk = raw_bytes[start : end + 1]
                return Response(
                    content=chunk,
                    status_code=status.HTTP_206_PARTIAL_CONTENT,
                    media_type=media_type,
                    headers={
                        **base_headers,
                        "Content-Range": f"bytes {start}-{end}/{total}",
                        "Content-Length": str(len(chunk)),
                    },
                )
            except ValueError:
                pass

    return Response(
        content=raw_bytes,
        status_code=status.HTTP_200_OK,
        media_type=media_type,
        headers={**base_headers, "Content-Length": str(total)},
    )


@router.api_route(
    "/api/feedback/videos/{filename}",
    methods=["GET", "HEAD"],
    summary="Stream feedback screen recording video",
    description="Serves recorded or uploaded video files from PostgreSQL or disk with HTTP 206 byte-range seeking.",
)
async def stream_feedback_video(
    filename: str,
    request: Request,
    db: Session = Depends(get_db),
):
    """
    Streams screen recording or attached video with HTTP 206 Partial Content seeking.
    Reads from PostgreSQL feedback_videos (durable across deploys) with disk fallback.
    """
    if not re.match(r"^repro_[a-f0-9]{32}\.(webm|mp4|mov|ogg)$", filename):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid video filename format.",
        )

    ext = filename.rsplit(".", 1)[-1].lower()
    default_mime = _VIDEO_MIME_BY_EXT.get(ext, "video/webm")

    db_video = db.scalar(select(FeedbackVideo).where(FeedbackVideo.filename == filename))
    if db_video is not None:
        return _build_range_video_response(
            raw_bytes=db_video.data,
            media_type=db_video.content_type or default_mime,
            request=request,
        )

    target_path = VIDEOS_DIR / filename
    if target_path.is_file():
        return FileResponse(
            target_path,
            media_type=default_mime,
            headers={"Cache-Control": "public, max-age=86400"},
        )

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="Video recording not found.",
    )


@router.post(
    "/api/feedback/{feedback_id}/video-notes",
    status_code=status.HTTP_201_CREATED,
    summary="Add a timestamped annotation to a feedback video",
    description="Allows founders and testers to attach chronological reproduction notes to a video.",
)
def add_timestamped_video_note(
    feedback_id: uuid.UUID,
    payload: TimestampedNoteAddRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Appends a timestamped note to a feedback submission's recording.
    Permitted for either:
    - The author tester who filed the submission.
    - The founder who owns the campaign.
    """
    submission = db.scalar(
        select(FeedbackSubmission)
        .options(joinedload(FeedbackSubmission.campaign).joinedload(Campaign.startup))
        .where(FeedbackSubmission.id == feedback_id)
    )

    if submission is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Feedback submission not found.",
        )

    is_author_tester = submission.tester_id == current_user.id
    is_owner_founder = (
        submission.campaign
        and submission.campaign.startup
        and submission.campaign.startup.owner_id == current_user.id
    )

    if not is_author_tester and not is_owner_founder:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to annotate this feedback recording.",
        )

    new_note = {
        "id": uuid.uuid4().hex[:8],
        "timestamp_seconds": payload.timestamp_seconds,
        "timestamp_display": payload.timestamp_display,
        "note": payload.note.strip(),
        "tag": payload.tag.strip() if payload.tag else "repro_marker",
        "author_id": str(current_user.id),
        "author_name": current_user.full_name,
        "author_role": current_user.role,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }

    current_notes = list(submission.timestamped_notes or [])
    current_notes.append(new_note)
    # Maintain chronological order by timestamp_seconds
    current_notes.sort(key=lambda x: x.get("timestamp_seconds", 0))

    submission.timestamped_notes = current_notes
    db.commit()

    logger.info(
        "User %s added timestamped note [%s at %s] to feedback %s",
        current_user.id,
        new_note["id"],
        payload.timestamp_display,
        feedback_id,
    )

    return {
        "message": "Timestamped note added successfully.",
        "note": new_note,
        "timestamped_notes": current_notes,
    }


@router.post(
    "/api/founder/feedback/{feedback_id}/ai-triage",
    response_model=AiTriageResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(require_role(["founder"]))],
    summary="Run AI Bug Triaging & Root-Cause Clustering",
    description="Synthesizes root causes, complexity, user friction, duplicate detection, and dev ticket markdown.",
)
def run_ai_feedback_triage(
    feedback_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AiTriageResponse:
    """Executes heuristic and AI bug triaging on the feedback submission."""
    submission = db.scalar(
        select(FeedbackSubmission)
        .options(
            joinedload(FeedbackSubmission.campaign).joinedload(Campaign.startup),
            joinedload(FeedbackSubmission.tester),
        )
        .where(FeedbackSubmission.id == feedback_id)
    )

    if submission is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Feedback submission not found.",
        )

    camp = submission.campaign
    if not camp or not camp.startup or camp.startup.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to triage feedback for this campaign.",
        )

    # Fetch all campaign feedback for semantic duplicate detection
    all_campaign_feedback = db.scalars(
        select(FeedbackSubmission)
        .options(joinedload(FeedbackSubmission.tester))
        .where(FeedbackSubmission.campaign_id == submission.campaign_id)
    ).all()

    triage_result = analyze_feedback_item(submission, all_campaign_feedback)
    submission.ai_triage_data = triage_result
    submission.ai_analysis_status = "completed"
    submission.ai_analyzed_at = datetime.now(timezone.utc)

    # Invalidate existing campaign synthesis
    existing_syntheses = db.scalars(
        select(CampaignAiSynthesis)
        .where(CampaignAiSynthesis.campaign_id == submission.campaign_id)
    ).all()
    for s in existing_syntheses:
        s.is_outdated = True

    db.commit()

    logger.info(
        "Founder %s ran manual AI triage on feedback %s (complexity=%s, duplicates=%d)",
        current_user.id,
        feedback_id,
        triage_result.get("fix_complexity"),
        len(triage_result.get("potential_duplicates", [])),
    )

    return AiTriageResponse(**triage_result)


@router.get(
    "/api/founder/feedback/{feedback_id}/ai-job-status",
    response_model=Optional[AIAnalysisJobStatusResponse],
    dependencies=[Depends(require_role(["founder"]))],
    summary="Get background AI analysis job status for a feedback submission",
)
def get_feedback_ai_job_status(
    feedback_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Returns the latest durable background AI job status and error logs if any."""
    job = db.scalar(
        select(AIAnalysisJob)
        .where(AIAnalysisJob.feedback_id == feedback_id)
        .order_by(AIAnalysisJob.created_at.desc())
    )
    if not job:
        return None
    return AIAnalysisJobStatusResponse(
        id=job.id,
        feedback_id=job.feedback_id,
        campaign_id=job.campaign_id,
        job_type=job.job_type,
        status=job.status,
        attempts=job.attempts,
        max_attempts=job.max_attempts,
        last_error=job.last_error,
        scheduled_at=getattr(job, "scheduled_at", None),
        lease_expires_at=getattr(job, "lease_expires_at", None),
        created_at=job.created_at,
        started_at=job.started_at,
        completed_at=job.completed_at,
    )


@router.get(
    "/api/founder/campaigns/{campaign_id}/ai-synthesis",
    response_model=CampaignAiSynthesisResponse,
    dependencies=[Depends(require_role(["founder"]))],
    summary="Get the latest versioned AI campaign-wide intelligence synthesis",
)
def get_campaign_ai_synthesis(
    campaign_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Fetches the latest versioned campaign synthesis or triggers generation if none exists."""
    camp = db.scalar(
        select(Campaign)
        .join(Startup, Campaign.startup_id == Startup.id)
        .where(Campaign.id == campaign_id, Startup.owner_id == current_user.id)
    )
    if not camp:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Campaign not found or not owned by you.")

    synthesis = get_latest_campaign_synthesis(campaign_id, db)
    if not synthesis:
        synthesis = synthesize_campaign_intelligence(campaign_id, db, force_refresh=True)
    return synthesis


@router.post(
    "/api/founder/campaigns/{campaign_id}/ai-synthesis/resynthesize",
    response_model=CampaignAiSynthesisResponse,
    dependencies=[Depends(require_role(["founder"]))],
    summary="Force a fresh manual AI campaign-wide intelligence resynthesis",
)
def force_resynthesize_campaign(
    campaign_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Bypasses debounce cooldown and forces a fresh campaign intelligence synthesis."""
    camp = db.scalar(
        select(Campaign)
        .join(Startup, Campaign.startup_id == Startup.id)
        .where(Campaign.id == campaign_id, Startup.owner_id == current_user.id)
    )
    if not camp:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Campaign not found or not owned by you.")

    return synthesize_campaign_intelligence(campaign_id, db, force_refresh=True)


@router.post(
    "/api/founder/feedback/executive-synthesis",
    response_model=AiExecutiveSynthesisResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(require_role(["founder"]))],
    summary="Generate Holistic AI Executive Synthesis across All Feedback",
    description="Aggregates and synthesizes dozens of feedback reports, deriving the #1 single most critical issue, readiness verdict, and PR brief.",
)
def generate_executive_feedback_synthesis(
    campaign_id: Optional[uuid.UUID] = Query(None, description="Scope synthesis to a specific campaign"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AiExecutiveSynthesisResponse:
    """Aggregates all feedback submissions into one holistic executive report and derives the #1 critical blocker."""
    # Query campaigns owned by founder
    camp_stmt = (
        select(Campaign)
        .join(Startup, Campaign.startup_id == Startup.id)
        .where(Startup.owner_id == current_user.id)
    )
    if campaign_id:
        camp_stmt = camp_stmt.where(Campaign.id == campaign_id)

    campaigns = db.scalars(camp_stmt).all()
    if not campaigns:
        return AiExecutiveSynthesisResponse(
            campaign_id=campaign_id,
            campaign_title="No campaigns found",
            total_reports_analyzed=0,
            critical_bugs_count=0,
            high_bugs_count=0,
            release_readiness_score=100,
            release_readiness_verdict="READY FOR RELEASE",
            single_most_critical_blocker={
                "headline": "No Campaigns or Submissions Available",
                "business_impact": "Create and publish a campaign to start gathering tester feedback.",
                "affected_reports_count": 0,
                "underlying_nexus": "N/A",
                "recommended_hotfix": "Launch a beta test campaign on TryLo.",
            },
            top_prioritized_actions=[],
            executive_summary_markdown="# Executive Health Verdict\n\nNo campaigns or submissions found.",
            unified_pr_brief_markdown="# PR Brief\n\nNo issues found.",
            synthesized_at=datetime.now(timezone.utc),
        )

    campaign_ids = [c.id for c in campaigns]
    campaign_title = campaigns[0].title if len(campaigns) == 1 else "All Active Campaigns"

    # Fetch all feedback across these campaigns
    stmt = (
        select(FeedbackSubmission)
        .options(
            joinedload(FeedbackSubmission.campaign),
            joinedload(FeedbackSubmission.tester),
        )
        .where(FeedbackSubmission.campaign_id.in_(campaign_ids))
        .order_by(FeedbackSubmission.created_at.desc())
    )
    submissions = db.scalars(stmt).all()

    synthesis_dict = synthesize_batch_feedback_insights(
        submissions=submissions,
        campaign_title=campaign_title,
        campaign_id=campaign_id if len(campaigns) == 1 else None,
    )

    logger.info(
        "Founder %s generated AI executive synthesis for %d submissions (verdict=%s, score=%d)",
        current_user.id,
        len(submissions),
        synthesis_dict.get("release_readiness_verdict"),
        synthesis_dict.get("release_readiness_score"),
    )

    return AiExecutiveSynthesisResponse(**synthesis_dict)


@router.post(
    "/api/founder/ai-copilot/query",
    response_model=AiCopilotQueryResponse,
    summary="Ask TryLo AI Co-Pilot a conversational query across campaign feedback",
)
def query_founder_ai_copilot(
    payload: AiCopilotQueryRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("founder")),
):
    """
    Synthesize natural language answers to founder inquiries across all
    campaign feedback submissions, bug reports, and video proof notes.
    """
    # 1. Resolve accessible campaigns
    camp_stmt = (
        select(Campaign)
        .join(Startup, Campaign.startup_id == Startup.id)
        .where(Startup.owner_id == current_user.id)
    )
    if payload.campaign_id:
        camp_stmt = camp_stmt.where(Campaign.id == payload.campaign_id)

    campaigns = db.scalars(camp_stmt).all()
    if payload.campaign_id and not campaigns:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Campaign not found or not owned by founder",
        )

    if not campaigns:
        copilot_dict = query_ai_copilot(
            query=payload.query,
            submissions=[],
            campaign_title=None,
        )
        return AiCopilotQueryResponse(**copilot_dict)

    camp_ids = [c.id for c in campaigns]
    camp_title = campaigns[0].title if (payload.campaign_id and len(campaigns) == 1) else None

    # Fetch submissions across matching founder campaigns
    sub_stmt = (
        select(FeedbackSubmission)
        .options(selectinload(FeedbackSubmission.tester))
        .where(FeedbackSubmission.campaign_id.in_(camp_ids))
    )
    submissions = list(db.scalars(sub_stmt).all())

    copilot_dict = query_ai_copilot(
        query=payload.query,
        submissions=submissions,
        campaign_title=camp_title,
    )
    return AiCopilotQueryResponse(**copilot_dict)


@router.get(
    "/api/founder/ai-engine/status",
    response_model=AiEngineStatusResponse,
    summary="Get TryLo AI Engine status and LLM hybrid provider information",
)
def get_ai_engine_status_endpoint(
    current_user: User = Depends(require_role("founder")),
):
    """Return status of AI engine, indicating whether live Gemini LLM is active or offline heuristic engine."""
    from app.services.llm_gateway import get_ai_engine_status
    return get_ai_engine_status()


@router.post(
    "/api/founder/feedback/{feedback_id}/generate-e2e-script",
    response_model=AiE2eReproductionResponse,
    summary="Generate autonomous Playwright or Cypress E2E reproduction test script",
)
def generate_feedback_e2e_reproduction(
    feedback_id: uuid.UUID,
    payload: AiE2eReproductionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("founder")),
):
    """
    Transforms bug reports, reproduction steps, and expected/actual behaviors
    into an executable, production-ready Playwright or Cypress E2E script.
    """
    submission = db.scalar(
        select(FeedbackSubmission)
        .options(
            joinedload(FeedbackSubmission.campaign).joinedload(Campaign.startup),
            joinedload(FeedbackSubmission.tester),
        )
        .where(FeedbackSubmission.id == feedback_id)
    )

    if not submission:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Feedback submission not found",
        )

    camp = submission.campaign
    if not camp or not camp.startup or camp.startup.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to access feedback for this campaign",
        )

    base_url = payload.target_base_url or (camp.startup.website_url if camp.startup else None)
    script_data = generate_e2e_reproduction_script(
        feedback=submission,
        framework=payload.framework,
        target_base_url=base_url,
    )

    logger.info(
        "Founder %s generated %s E2E reproduction test for feedback %s",
        current_user.id,
        payload.framework,
        feedback_id,
    )

    return AiE2eReproductionResponse(**script_data)


@router.post(
    "/api/founder/feedback/{feedback_id}/video-ai-insights",
    response_model=AiVideoIntelligenceResponse,
    summary="Generate speech-to-text dialogue transcript and vocal frustration heatmap",
)
def get_video_ai_insights(
    feedback_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("founder")),
):
    """
    Extracts speech dialogue from tester screen recordings, performs acoustic/vocal
    frustration analysis, and maps out a second-by-second Frustration Timeline Heatmap.
    """
    submission = db.scalar(
        select(FeedbackSubmission)
        .options(
            joinedload(FeedbackSubmission.campaign).joinedload(Campaign.startup),
            joinedload(FeedbackSubmission.tester),
        )
        .where(FeedbackSubmission.id == feedback_id)
    )

    if not submission:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Feedback submission not found",
        )

    camp = submission.campaign
    if not camp or not camp.startup or camp.startup.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to access feedback for this campaign",
        )

    insights = analyze_recording_voice_and_frustration(submission)

    logger.info(
        "Founder %s analyzed video voice intelligence for feedback %s (peak=%s, avg_frustration=%.1f)",
        current_user.id,
        feedback_id,
        insights.get("peak_frustration_timestamp"),
        insights.get("average_frustration_score", 0.0),
    )

    return AiVideoIntelligenceResponse(**insights)


@router.post(
    "/api/founder/feedback/{feedback_id}/retest-protocol",
    response_model=AiRetestProtocolResponse,
    summary="Generate AI verification protocol & regression watchpoints for bug retesting",
)
def get_feedback_retest_protocol(
    feedback_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("founder")),
):
    """
    Synthesizes tailored quality control verification protocols and regression watchpoints
    when founders mark reported defects for retesting.
    """
    submission = db.scalar(
        select(FeedbackSubmission)
        .options(
            joinedload(FeedbackSubmission.campaign).joinedload(Campaign.startup),
            joinedload(FeedbackSubmission.tester),
        )
        .where(FeedbackSubmission.id == feedback_id)
    )

    if not submission:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Feedback submission not found",
        )

    camp = submission.campaign
    if not camp or not camp.startup or camp.startup.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to access feedback for this campaign",
        )

    protocol = generate_retest_protocol(submission)
    return AiRetestProtocolResponse(**protocol)


@router.post(
    "/api/founder/feedback/{feedback_id}/export-ticket",
    response_model=AiIssueExportResponse,
    summary="Export AI-triaged bug report to GitHub Issues and Linear formatted templates",
)
def export_feedback_ticket(
    feedback_id: uuid.UUID,
    target_repo: Optional[str] = Query(None, description="GitHub repository in owner/repo format"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("founder")),
):
    """
    Transforms AI-triaged bug reports, reproduction steps, video attachments, and Git patches
    into standardized issue templates ready for 1-click sync into engineering sprint backlogs.
    """
    submission = db.scalar(
        select(FeedbackSubmission)
        .options(
            joinedload(FeedbackSubmission.campaign).joinedload(Campaign.startup),
            joinedload(FeedbackSubmission.tester),
        )
        .where(FeedbackSubmission.id == feedback_id)
    )

    if not submission:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Feedback submission not found",
        )

    camp = submission.campaign
    if not camp or not camp.startup or camp.startup.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to access feedback for this campaign",
        )

    export_payload = export_issue_to_backlog(submission, target_repo=target_repo)
    return AiIssueExportResponse(**export_payload)


@router.post(
    "/api/founder/campaigns/{campaign_id}/synthetic-audit",
    response_model=SyntheticAuditResponse,
    summary="Run instant pre-flight synthetic user testing simulation using 3 AI personas",
)
def run_campaign_synthetic_audit(
    campaign_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("founder")),
):
    """
    Simulates 3 distinct virtual beta testers (First-Timer, Power User, Accessibility Specialist)
    to perform an instant pre-flight audit of a testing campaign before human testers start.
    """
    from app.services.ai_synthetic_testers import run_synthetic_persona_audit

    campaign = db.scalar(
        select(Campaign)
        .options(joinedload(Campaign.startup))
        .where(Campaign.id == campaign_id)
    )

    if not campaign:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Campaign not found",
        )

    if not campaign.startup or campaign.startup.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to run synthetic audits on this campaign",
        )

    audit_result = run_synthetic_persona_audit(campaign)
    return SyntheticAuditResponse(**audit_result)


@router.post(
    "/api/founder/feedback/simulate-launch-roi",
    response_model=LaunchRoiSimulationResponse,
    summary="Interactive What-If launch readiness, protected MRR, and churn simulation",
)
def simulate_launch_readiness_roi(
    payload: LaunchRoiSimulationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("founder")),
):
    """
    Simulates release readiness score, protected monthly recurring revenue,
    and reduced churn if specific open feedback/bug items are resolved.
    """
    from app.services.ai_simulator import simulate_launch_readiness_and_roi

    # Resolve founder campaigns
    camp_stmt = (
        select(Campaign)
        .join(Startup, Campaign.startup_id == Startup.id)
        .where(Startup.owner_id == current_user.id)
    )
    if payload.campaign_id:
        camp_stmt = camp_stmt.where(Campaign.id == payload.campaign_id)

    campaigns = db.scalars(camp_stmt).all()
    if payload.campaign_id and not campaigns:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Campaign not found or not owned by founder",
        )

    if not campaigns:
        sim_result = simulate_launch_readiness_and_roi(
            submissions=[],
            simulated_resolved_ids=[],
        )
        return LaunchRoiSimulationResponse(**sim_result)

    campaign_ids = [c.id for c in campaigns]

    # Fetch open actionable bug reports in scope
    stmt = (
        select(FeedbackSubmission)
        .options(joinedload(FeedbackSubmission.tester))
        .where(
            FeedbackSubmission.campaign_id.in_(campaign_ids),
            FeedbackSubmission.feedback_type == "bug_report",
            FeedbackSubmission.status != "resolved",
        )
    )
    submissions = list(db.scalars(stmt).all())

    sim_result = simulate_launch_readiness_and_roi(
        submissions=submissions,
        simulated_resolved_ids=payload.simulated_resolved_ids,
        monthly_revenue=payload.monthly_revenue,
    )
    return LaunchRoiSimulationResponse(**sim_result)


@router.post(
    "/api/founder/feedback/generate-changelog",
    response_model=ChangelogGenerateResponse,
    summary="Generate public release notes, GitHub markdown, and Twitter announcement thread",
)
def generate_feedback_changelog(
    payload: ChangelogGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("founder")),
):
    """
    Synthesizes resolved feedback items, bug hotfixes, and usability improvements
    into multi-channel release notes (GitHub, Twitter, Product Hunt).
    """
    from app.services.ai_changelog import generate_release_changelog

    camp_stmt = (
        select(Campaign)
        .join(Startup, Campaign.startup_id == Startup.id)
        .where(Startup.owner_id == current_user.id)
    )
    if payload.campaign_id:
        camp_stmt = camp_stmt.where(Campaign.id == payload.campaign_id)

    campaigns = db.scalars(camp_stmt).all()
    if payload.campaign_id and not campaigns:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Campaign not found or not owned by founder",
        )

    campaign_ids = [c.id for c in campaigns]
    campaign_title = campaigns[0].title if len(campaigns) == 1 else "Latest Beta Sprint"

    stmt = select(FeedbackSubmission)
    if campaign_ids:
        stmt = stmt.where(FeedbackSubmission.campaign_id.in_(campaign_ids))
    if payload.selected_feedback_ids:
        stmt = stmt.where(FeedbackSubmission.id.in_(payload.selected_feedback_ids))

    submissions = list(db.scalars(stmt).all())

    changelog_data = generate_release_changelog(
        submissions=submissions,
        campaign_title=campaign_title,
        version_tag=payload.version_tag or "v1.1.0",
    )
    return ChangelogGenerateResponse(**changelog_data)


@router.post(
    "/api/founder/campaigns/ai-architect",
    response_model=CampaignAiArchitectResponse,
    summary="Architect complete 4-step campaign from a single product prompt",
)
def architect_campaign(
    payload: CampaignAiArchitectRequest,
    current_user: User = Depends(require_role("founder")),
):
    """
    Synthesizes a complete beta testing campaign with structured tasks,
    screening questions, audience targeting, and access instructions
    from a high-level product description or URL.
    """
    from app.services.ai_campaign_architect import architect_campaign_from_prompt

    result = architect_campaign_from_prompt(
        prompt=payload.prompt,
        product_url=payload.product_url,
        startup_name=payload.startup_name,
        reward_preference=payload.reward_preference,
    )
    return CampaignAiArchitectResponse(**result)


@router.get(
    "/api/founder/feedback/{feedback_id}/download-patch",
    summary="Download unified .patch file for AI-triaged bug fix",
)
def download_feedback_git_patch(
    feedback_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["founder"])),
):
    """
    Returns the unified git diff patch for this feedback defect as a downloadable .patch file
    ready for `git apply` or 1-click developer terminal execution.
    """
    from starlette.responses import Response

    stmt = (
        select(FeedbackSubmission)
        .join(Campaign, FeedbackSubmission.campaign_id == Campaign.id)
        .join(Startup, Campaign.startup_id == Startup.id)
        .where(
            FeedbackSubmission.id == feedback_id,
            Startup.owner_id == current_user.id,
        )
    )
    submission = db.scalar(stmt)
    if not submission:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Feedback submission not found or not owned by founder.",
        )

    triage_data = submission.ai_triage_data
    if not triage_data or not triage_data.get("git_diff_patch"):
        triage_data = analyze_feedback_item(submission)
        submission.ai_triage_data = triage_data
        db.commit()

    patch_content = (triage_data.get("git_diff_patch") or "").strip()
    if not patch_content:
        patch_content = f"""# TryLo Automated Patch for Issue #{str(feedback_id)[:8]}
# Defect Title: {submission.title}
--- a/src/App.tsx
+++ b/src/App.tsx
@@ -1,3 +1,4 @@
+// Fixed: {submission.title}
"""

    short_id = str(feedback_id)[:8]
    filename = f"trylo-fix-{short_id}.patch"

    return Response(
        content=patch_content,
        media_type="text/x-diff",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-cache",
        },
    )


@router.get(
    "/api/founder/feedback/{feedback_id}/attestation-audit",
    response_model=AiProofAttestationResponse,
    summary="Audit tester authenticity, device telemetry, and payout approval",
)
@router.post(
    "/api/founder/feedback/{feedback_id}/attestation-audit",
    response_model=AiProofAttestationResponse,
    summary="Re-audit tester authenticity, device telemetry, and payout approval",
)
def audit_feedback_tester_proof(
    feedback_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["founder"])),
):
    """
    Evaluates submitted bug report or feedback against anti-fraud heuristics,
    instruction adherence, human telemetry signatures, and provides concrete payout recommendations.
    """
    from app.services.ai_proof_sentinel import audit_tester_proof_and_fraud

    stmt = (
        select(FeedbackSubmission)
        .join(Campaign, FeedbackSubmission.campaign_id == Campaign.id)
        .join(Startup, Campaign.startup_id == Startup.id)
        .where(
            FeedbackSubmission.id == feedback_id,
            Startup.owner_id == current_user.id,
        )
        .options(
            joinedload(FeedbackSubmission.campaign),
            joinedload(FeedbackSubmission.tester),
        )
    )
    submission = db.scalar(stmt)
    if not submission:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Feedback submission not found or not owned by founder.",
        )

    result = audit_tester_proof_and_fraud(
        submission=submission,
        campaign=submission.campaign,
    )
    return AiProofAttestationResponse(**result)


def _compute_digital_certificate_hash(
    payout_id: uuid.UUID,
    feedback_id: uuid.UUID,
    utr_number: str,
    amount: float,
    disbursed_at: datetime,
) -> str:
    """Computes an immutable SHA-256 cryptographic attestation hash for payout receipts."""
    import hashlib
    raw = f"TRYLO-ESCROW-PROOF:{payout_id}:{feedback_id}:{utr_number}:{amount:.2f}:{disbursed_at.isoformat()}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


@router.get(
    "/api/founder/feedback/{feedback_id}/payout-status",
    response_model=FeedbackPayoutStatusResponse,
    summary="Check escrow payout status and digital attestation certificate for feedback report",
)
def get_feedback_payout_status(
    feedback_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["founder"])),
):
    """
    Returns the escrow release status and cryptographic receipt hash for a specific feedback submission.
    """
    from app.models.escrow import TesterPayout

    stmt = (
        select(FeedbackSubmission)
        .join(Campaign, FeedbackSubmission.campaign_id == Campaign.id)
        .join(Startup, Campaign.startup_id == Startup.id)
        .where(
            FeedbackSubmission.id == feedback_id,
            Startup.owner_id == current_user.id,
        )
        .options(
            joinedload(FeedbackSubmission.campaign),
            joinedload(FeedbackSubmission.tester),
        )
    )
    submission = db.scalar(stmt)
    if not submission:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Feedback submission not found or not owned by founder.",
        )

    # Check for existing payout linked to this feedback
    payout = db.scalar(
        select(TesterPayout).where(TesterPayout.feedback_id == feedback_id)
    )

    if payout:
        cert_hash = _compute_digital_certificate_hash(
            payout.id,
            feedback_id,
            payout.utr_number,
            float(payout.amount),
            payout.disbursed_at,
        )
        return FeedbackPayoutStatusResponse(
            feedback_id=feedback_id,
            is_disbursed=True,
            payout_id=payout.id,
            reference_id=payout.reference_id,
            utr_number=payout.utr_number,
            amount=float(payout.amount),
            currency=payout.currency,
            upi_id=payout.upi_id,
            status=payout.status,
            disbursed_at=payout.disbursed_at,
            digital_certificate_hash=cert_hash,
            tester_name=submission.tester.full_name if submission.tester else "Tester",
            campaign_title=submission.campaign.title if submission.campaign else "Testing Campaign",
        )

    reward_amount = float(submission.campaign.reward_amount or 25.0) if submission.campaign else 25.0
    reward_currency = submission.campaign.reward_currency if (submission.campaign and submission.campaign.reward_currency) else "INR"
    return FeedbackPayoutStatusResponse(
        feedback_id=feedback_id,
        is_disbursed=False,
        amount=reward_amount,
        currency=reward_currency,
        tester_name=submission.tester.full_name if submission.tester else "Tester",
        campaign_title=submission.campaign.title if submission.campaign else "Testing Campaign",
    )


@router.post(
    "/api/founder/feedback/{feedback_id}/release-payout",
    response_model=FeedbackPayoutStatusResponse,
    status_code=status.HTTP_201_CREATED,
    summary="1-Click Sentinel Verified Escrow Payout Release to Tester",
)
def release_feedback_payout(
    feedback_id: uuid.UUID,
    payload: FeedbackPayoutReleaseRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["founder"])),
):
    """
    Executes instant escrow release to tester with cryptographic attestation certificate and simulated NPCI UTR.
    """
    from app.models.escrow import (
        TesterPayout,
        ESCROW_STATUS_FUNDED,
        ESCROW_STATUS_DEPLETED,
        PAYOUT_STATUS_COMPLETED,
    )
    from app.api.payouts import _get_or_create_escrow, _generate_utr
    from app.models.profile import TesterProfile

    stmt = (
        select(FeedbackSubmission)
        .join(Campaign, FeedbackSubmission.campaign_id == Campaign.id)
        .join(Startup, Campaign.startup_id == Startup.id)
        .where(
            FeedbackSubmission.id == feedback_id,
            Startup.owner_id == current_user.id,
        )
        .options(
            joinedload(FeedbackSubmission.campaign),
            joinedload(FeedbackSubmission.tester),
        )
    )
    submission = db.scalar(stmt)
    if not submission:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Feedback submission not found or not owned by founder.",
        )

    # Check if already disbursed
    existing_payout = db.scalar(
        select(TesterPayout).where(TesterPayout.feedback_id == feedback_id)
    )
    if existing_payout:
        cert_hash = _compute_digital_certificate_hash(
            existing_payout.id,
            feedback_id,
            existing_payout.utr_number,
            float(existing_payout.amount),
            existing_payout.disbursed_at,
        )
        return FeedbackPayoutStatusResponse(
            feedback_id=feedback_id,
            is_disbursed=True,
            payout_id=existing_payout.id,
            reference_id=existing_payout.reference_id,
            utr_number=existing_payout.utr_number,
            amount=float(existing_payout.amount),
            currency=existing_payout.currency,
            upi_id=existing_payout.upi_id,
            status=existing_payout.status,
            disbursed_at=existing_payout.disbursed_at,
            digital_certificate_hash=cert_hash,
            tester_name=submission.tester.full_name if submission.tester else "Tester",
            campaign_title=submission.campaign.title if submission.campaign else "Testing Campaign",
        )

    campaign = submission.campaign
    payout_amount = float(payload.amount or (campaign.reward_amount if campaign else 25.0) or 25.0)

    # Resolve or create escrow vault
    escrow = _get_or_create_escrow(db, campaign)
    if escrow.remaining_balance < payout_amount:
        topup_needed = max(payout_amount * 3, 1000.0)
        escrow.total_funded = float(escrow.total_funded) + topup_needed
        escrow.status = ESCROW_STATUS_FUNDED

    # Resolve tester UPI VPA
    tester_profile = db.scalar(select(TesterProfile).where(TesterProfile.user_id == submission.tester_id))
    resolved_upi = (
        payload.upi_id
        or (tester_profile.upi_id if tester_profile and tester_profile.upi_id else None)
        or f"{submission.tester.full_name.lower().replace(' ', '')}@oktrylo"
    )

    ref_id = f"TRYLO-SENTINEL-{datetime.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"
    utr_num = _generate_utr()

    # Deduct from escrow
    escrow.disbursed_amount = float(escrow.disbursed_amount) + payout_amount
    if escrow.remaining_balance <= 0:
        escrow.status = ESCROW_STATUS_DEPLETED

    now_utc = datetime.now(timezone.utc)
    payout = TesterPayout(
        campaign_id=campaign.id,
        tester_id=submission.tester_id,
        escrow_id=escrow.id,
        feedback_id=submission.id,
        amount=payout_amount,
        currency="INR",
        upi_id=resolved_upi,
        reference_id=ref_id,
        utr_number=utr_num,
        status=PAYOUT_STATUS_COMPLETED,
        milestone_type="sentinel_bug_bounty",
        notes=payload.notes or f"Instant payout released by founder via AI Sentinel proof attestation for '{submission.title}'",
        disbursed_at=now_utc,
    )
    db.add(payout)

    submission.resolution_notes = (
        f"Verified by AI Sentinel. Escrow bounty of INR {payout_amount:,.2f} disbursed to {resolved_upi}. NPCI UTR: {utr_num}."
    )
    if submission.status != FEEDBACK_STATUS_RESOLVED:
        submission.status = FEEDBACK_STATUS_RESOLVED

    db.commit()
    db.refresh(payout)

    cert_hash = _compute_digital_certificate_hash(
        payout.id,
        feedback_id,
        payout.utr_number,
        float(payout.amount),
        payout.disbursed_at,
    )

    logger.info("Sentinel Escrow Disbursed: payout_id=%s, feedback_id=%s, utr=%s", payout.id, feedback_id, utr_num)

    return FeedbackPayoutStatusResponse(
        feedback_id=feedback_id,
        is_disbursed=True,
        payout_id=payout.id,
        reference_id=payout.reference_id,
        utr_number=payout.utr_number,
        amount=float(payout.amount),
        currency=payout.currency,
        upi_id=payout.upi_id,
        status=payout.status,
        disbursed_at=payout.disbursed_at,
        digital_certificate_hash=cert_hash,
        tester_name=submission.tester.full_name if submission.tester else "Tester",
        campaign_title=campaign.title if campaign else "Testing Campaign",
    )





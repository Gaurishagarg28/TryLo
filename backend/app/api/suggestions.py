"""FastAPI Routes for Tester Suggestions to Founders."""

from datetime import datetime, timezone
import logging
from typing import List, Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user, require_role
from app.db.session import get_db
from app.models.application import APPLICATION_STATUS_ACCEPTED, CampaignApplication
from app.models.campaign import CAMPAIGN_STATUS_PUBLISHED, Campaign
from app.models.startup import Startup
from app.models.suggestion import (
    SUGGESTION_STATUS_DECLINED,
    SUGGESTION_STATUS_IMPLEMENTED,
    SUGGESTION_STATUS_PLANNED,
    SUGGESTION_STATUS_SUBMITTED,
    SUGGESTION_STATUS_UNDER_REVIEW,
    TesterSuggestion,
)
from app.models.user import User
from app.schemas.suggestion import (
    FounderSuggestionReviewRequest,
    SuggestionCampaignOption,
    TesterSuggestionCreateRequest,
    TesterSuggestionItemResponse,
    TesterSuggestionListResponse,
    TesterSuggestionStats,
)

logger = logging.getLogger("trylo.suggestions")

router = APIRouter(tags=["Tester Suggestions"])


def _serialize_suggestion(item: TesterSuggestion) -> TesterSuggestionItemResponse:
    tester = item.tester
    tester_profile = getattr(tester, "tester_profile", None) if tester else None
    return TesterSuggestionItemResponse(
        id=item.id,
        campaign_id=item.campaign_id,
        campaign_title=item.campaign.title if item.campaign else "Campaign",
        startup_id=item.startup_id,
        startup_name=item.startup.name if item.startup else "Startup",
        tester_id=item.tester_id,
        tester_name=tester.full_name if tester else "Beta Tester",
        tester_experience_level=tester_profile.experience_level if tester_profile else None,
        tester_tier=tester_profile.verification_tier if tester_profile else 1,
        category=item.category,
        impact_level=item.impact_level,
        title=item.title,
        suggestion_body=item.suggestion_body,
        expected_benefit=item.expected_benefit,
        status=item.status,
        founder_reply=item.founder_reply,
        founder_replied_at=item.founder_replied_at,
        is_endorsed_by_founder=item.is_endorsed_by_founder,
        created_at=item.created_at,
        updated_at=item.updated_at,
    )


def _compute_stats(items: List[TesterSuggestion]) -> TesterSuggestionStats:
    return TesterSuggestionStats(
        total=len(items),
        submitted=sum(1 for i in items if i.status == SUGGESTION_STATUS_SUBMITTED),
        under_review=sum(1 for i in items if i.status == SUGGESTION_STATUS_UNDER_REVIEW),
        planned=sum(1 for i in items if i.status == SUGGESTION_STATUS_PLANNED),
        implemented=sum(1 for i in items if i.status == SUGGESTION_STATUS_IMPLEMENTED),
        declined=sum(1 for i in items if i.status == SUGGESTION_STATUS_DECLINED),
    )


@router.get(
    "/api/tester/suggestions/campaigns",
    response_model=List[SuggestionCampaignOption],
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(require_role(["tester"]))],
    summary="List campaigns available for a tester to send product suggestions",
)
def list_tester_suggestion_campaigns(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[SuggestionCampaignOption]:
    accepted_campaign_ids = set(
        db.scalars(
            select(CampaignApplication.campaign_id).where(
                CampaignApplication.tester_id == current_user.id,
                CampaignApplication.status == APPLICATION_STATUS_ACCEPTED,
            )
        ).all()
    )

    campaigns = list(
        db.scalars(
            select(Campaign)
            .options(joinedload(Campaign.startup))
            .where(
                or_(
                    Campaign.id.in_(accepted_campaign_ids) if accepted_campaign_ids else sa_false(),
                    Campaign.status == CAMPAIGN_STATUS_PUBLISHED,
                )
            )
            .order_by(Campaign.created_at.desc())
        ).all()
    )

    options = [
        SuggestionCampaignOption(
            campaign_id=c.id,
            campaign_title=c.title,
            startup_id=c.startup_id,
            startup_name=c.startup.name if c.startup else "Startup",
            product_type=c.product_type,
            is_enrolled=c.id in accepted_campaign_ids,
        )
        for c in campaigns
    ]
    # Show enrolled campaigns first so active missions are immediately at top
    options.sort(key=lambda o: (not o.is_enrolled, o.campaign_title.lower()))
    return options


def sa_false():
    from sqlalchemy import literal
    return literal(False)


@router.post(
    "/api/tester/suggestions",
    response_model=TesterSuggestionItemResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_role(["tester"]))],
    summary="Submit a product or UX suggestion directly to a campaign founder",
)
def create_tester_suggestion(
    payload: TesterSuggestionCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TesterSuggestionItemResponse:
    campaign = db.scalar(
        select(Campaign)
        .options(joinedload(Campaign.startup))
        .where(Campaign.id == payload.campaign_id)
    )
    if campaign is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Campaign not found.",
        )

    is_accepted = (
        db.scalar(
            select(CampaignApplication.id).where(
                CampaignApplication.campaign_id == campaign.id,
                CampaignApplication.tester_id == current_user.id,
                CampaignApplication.status == APPLICATION_STATUS_ACCEPTED,
            )
        )
        is not None
    )
    if campaign.status != CAMPAIGN_STATUS_PUBLISHED and not is_accepted:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can submit suggestions for published or enrolled campaigns only.",
        )

    now = datetime.now(timezone.utc)
    suggestion = TesterSuggestion(
        campaign_id=campaign.id,
        startup_id=campaign.startup_id,
        tester_id=current_user.id,
        category=payload.category,
        impact_level=payload.impact_level,
        title=payload.title.strip(),
        suggestion_body=payload.suggestion_body.strip(),
        expected_benefit=payload.expected_benefit.strip() if payload.expected_benefit else None,
        status=SUGGESTION_STATUS_SUBMITTED,
        created_at=now,
        updated_at=now,
    )
    db.add(suggestion)
    db.commit()

    created = db.scalar(
        select(TesterSuggestion)
        .options(
            joinedload(TesterSuggestion.campaign),
            joinedload(TesterSuggestion.startup),
            joinedload(TesterSuggestion.tester).joinedload(User.tester_profile),
        )
        .where(TesterSuggestion.id == suggestion.id)
    )
    logger.info(
        "Tester %s submitted suggestion %s to startup %s (campaign %s)",
        current_user.id,
        suggestion.id,
        campaign.startup_id,
        campaign.id,
    )
    return _serialize_suggestion(created)


@router.get(
    "/api/tester/suggestions",
    response_model=TesterSuggestionListResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(require_role(["tester"]))],
    summary="List all suggestions submitted by the current tester",
)
def list_my_tester_suggestions(
    status_filter: Optional[str] = Query(None, alias="status"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TesterSuggestionListResponse:
    all_items = list(
        db.scalars(
            select(TesterSuggestion)
            .options(
                joinedload(TesterSuggestion.campaign),
                joinedload(TesterSuggestion.startup),
                joinedload(TesterSuggestion.tester).joinedload(User.tester_profile),
            )
            .where(TesterSuggestion.tester_id == current_user.id)
            .order_by(TesterSuggestion.created_at.desc())
        ).all()
    )

    stats = _compute_stats(all_items)
    filtered = (
        [i for i in all_items if i.status == status_filter]
        if status_filter and status_filter != "all"
        else all_items
    )
    return TesterSuggestionListResponse(
        items=[_serialize_suggestion(i) for i in filtered],
        total=len(filtered),
        stats=stats,
    )


@router.get(
    "/api/founder/suggestions",
    response_model=TesterSuggestionListResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(require_role(["founder"]))],
    summary="List tester suggestions received across owned campaigns",
)
def list_founder_suggestions(
    campaign_id: Optional[uuid.UUID] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status"),
    category: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TesterSuggestionListResponse:
    stmt = (
        select(TesterSuggestion)
        .join(Startup, TesterSuggestion.startup_id == Startup.id)
        .options(
            joinedload(TesterSuggestion.campaign),
            joinedload(TesterSuggestion.startup),
            joinedload(TesterSuggestion.tester).joinedload(User.tester_profile),
        )
        .where(Startup.owner_id == current_user.id)
        .order_by(TesterSuggestion.created_at.desc())
    )
    if campaign_id:
        stmt = stmt.where(TesterSuggestion.campaign_id == campaign_id)

    scoped_items = list(db.scalars(stmt).all())
    stats = _compute_stats(scoped_items)

    filtered = scoped_items
    if status_filter and status_filter != "all":
        filtered = [i for i in filtered if i.status == status_filter]
    if category and category != "all":
        filtered = [i for i in filtered if i.category == category]
    if search and search.strip():
        q = search.strip().lower()
        filtered = [
            i
            for i in filtered
            if q in i.title.lower()
            or q in i.suggestion_body.lower()
            or (i.campaign and q in i.campaign.title.lower())
            or (i.tester and q in i.tester.full_name.lower())
        ]

    return TesterSuggestionListResponse(
        items=[_serialize_suggestion(i) for i in filtered],
        total=len(filtered),
        stats=stats,
    )


@router.patch(
    "/api/founder/suggestions/{suggestion_id}",
    response_model=TesterSuggestionItemResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(require_role(["founder"]))],
    summary="Update suggestion review status, founder reply, or endorsement",
)
def review_tester_suggestion(
    suggestion_id: uuid.UUID,
    payload: FounderSuggestionReviewRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TesterSuggestionItemResponse:
    suggestion = db.scalar(
        select(TesterSuggestion)
        .join(Startup, TesterSuggestion.startup_id == Startup.id)
        .options(
            joinedload(TesterSuggestion.campaign),
            joinedload(TesterSuggestion.startup),
            joinedload(TesterSuggestion.tester).joinedload(User.tester_profile),
        )
        .where(
            TesterSuggestion.id == suggestion_id,
            Startup.owner_id == current_user.id,
        )
    )
    if suggestion is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Suggestion not found.",
        )

    now = datetime.now(timezone.utc)
    suggestion.status = payload.status
    if payload.founder_reply is not None:
        clean_reply = payload.founder_reply.strip()
        suggestion.founder_reply = clean_reply or None
        if clean_reply:
            suggestion.founder_replied_at = now
    if payload.is_endorsed_by_founder is not None:
        suggestion.is_endorsed_by_founder = payload.is_endorsed_by_founder
    suggestion.updated_at = now

    db.commit()
    db.refresh(suggestion)
    return _serialize_suggestion(suggestion)

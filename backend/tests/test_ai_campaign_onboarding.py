"""Integration & Unit Tests for AI-Based Campaign Onboarding."""

import uuid
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import create_access_token, hash_password
from app.models.campaign import Campaign, CAMPAIGN_STATUS_DRAFT, CAMPAIGN_STATUS_PUBLISHED
from app.models.profile import FounderProfile
from app.models.startup import Startup
from app.models.user import User


def _create_user_with_cookie(
    client: TestClient,
    db: Session,
    full_name: str,
    email: str,
    role: str,
) -> User:
    user = User(
        full_name=full_name,
        email=email,
        password_hash=hash_password("SecurePass123!"),
        role=role,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_access_token(user_id=user.id, role=user.role)
    client.cookies.set(settings.COOKIE_NAME, token)
    return user


def _create_startup(db: Session, owner: User, name: str = "NovaLabs", slug: str = "novalabs") -> Startup:
    startup = Startup(
        owner_id=owner.id,
        name=name,
        slug=slug,
        company_stage="MVP",
        website_url="https://novalabs.example.com",
    )
    db.add(startup)
    db.commit()
    db.refresh(startup)
    return startup


def test_ai_onboard_requires_founder_auth(test_client: TestClient, db_session: Session):
    res_unauth = test_client.post(
        "/api/founder/campaigns/ai-onboard",
        json={"prompt": "Test our SaaS app with UI/UX testers and offer a Pro subscription perk."},
    )
    assert res_unauth.status_code == 401

    _create_user_with_cookie(test_client, db_session, "Tina Tester", "tina.onboard@example.com", "tester")
    res_tester = test_client.post(
        "/api/founder/campaigns/ai-onboard",
        json={"prompt": "Test our SaaS app with UI/UX testers and offer a Pro subscription perk."},
    )
    assert res_tester.status_code == 403


def test_ai_onboard_creates_perk_campaign_with_skills(test_client: TestClient, db_session: Session):
    founder = _create_user_with_cookie(test_client, db_session, "Alice Founder", "alice.onboard@example.com", "founder")
    startup = _create_startup(db_session, founder, name="PulseSaaS", slug="pulsesaas")

    res = test_client.post(
        "/api/founder/campaigns/ai-onboard",
        json={
            "startup_id": str(startup.id),
            "prompt": (
                "Launch a beta test for our analytics dashboard at https://beta.pulsesaas.io/app. "
                "Required skills: React, Security Audit, UI/UX Feedback. "
                "Perks: Free 1-year Pro subscription + Early Adopter badge. "
                "Need 30 beginner testers on Web Browser and Mac for 2 weeks."
            ),
            "auto_publish": False,
        },
    )
    assert res.status_code == 201
    data = res.json()

    assert data["startup_created"] is False
    assert str(data["startup_id"]) == str(startup.id)
    assert data["published"] is False

    camp = data["campaign"]
    assert camp["status"] == CAMPAIGN_STATUS_DRAFT
    assert camp["product_url"] == "https://beta.pulsesaas.io/app"
    assert camp["reward_type"] == "perk"
    assert camp["reward_amount"] is None
    assert camp["reward_currency"] is None
    assert "pro subscription" in (camp["reward_description"] or "").lower()
    assert camp["max_testers"] == 30
    assert camp["target_audience"]["experience_level"] == "Beginner"
    assert "React" in camp["target_audience"]["skills"]
    assert "Security Audit" in camp["target_audience"]["skills"]
    assert "Web Browser" in camp["target_audience"]["devices"]
    assert "Mac" in camp["target_audience"]["devices"]
    assert len(camp["testing_tasks"]) >= 3

    # Verify campaign actually persisted in founder's account
    get_res = test_client.get(f"/api/campaigns/{camp['id']}")
    assert get_res.status_code == 200
    assert get_res.json()["title"] == camp["title"]


def test_ai_onboard_parses_inr_monetary_bounty_and_auto_publishes(test_client: TestClient, db_session: Session):
    founder = _create_user_with_cookie(test_client, db_session, "Raj Founder", "raj.onboard@example.com", "founder")
    startup = _create_startup(db_session, founder, name="PayMitra", slug="paymitra")

    res = test_client.post(
        "/api/founder/campaigns/ai-onboard",
        json={
            "startup_id": str(startup.id),
            "prompt": (
                "Test our UPI expense ledger and transaction export flow. "
                "Required skills: Fintech Testing, QA Testing. "
                "Reward: ₹500 per tester in India on Android and Web Browser. Cap of 15 testers."
            ),
            "auto_publish": True,
        },
    )
    assert res.status_code == 201
    data = res.json()
    camp = data["campaign"]

    assert camp["reward_type"] == "monetary"
    assert camp["reward_amount"] == 500
    assert camp["reward_currency"] == "INR"
    assert camp["max_testers"] == 15
    assert "Android" in camp["target_audience"]["devices"]
    assert "India" in camp["target_audience"]["countries"]
    assert data["published"] is True
    assert camp["status"] == CAMPAIGN_STATUS_PUBLISHED


def test_ai_onboard_auto_creates_startup_when_founder_has_none(test_client: TestClient, db_session: Session):
    founder = _create_user_with_cookie(test_client, db_session, "Maya Founder", "maya.onboard@example.com", "founder")
    profile = FounderProfile(
        user_id=founder.id,
        startup_name="KiteFlow",
        industry="Developer Tools",
        company_stage="MVP",
        website_url="https://kiteflow.dev",
        city="Bengaluru",
        country="India",
    )
    db_session.add(profile)
    db_session.commit()

    res = test_client.post(
        "/api/founder/campaigns/ai-onboard",
        json={
            "prompt": (
                "Test our CLI & API developer portal. Required skills: API Testing, Python. "
                "Perks: $100 platform credits for testers."
            ),
        },
    )
    assert res.status_code == 201
    data = res.json()
    assert data["startup_created"] is True
    assert data["startup_name"] == "KiteFlow"
    assert data["campaign"]["product_url"] == "https://kiteflow.dev"
    assert data["campaign"]["product_type"] == "API / Developer Tool"

    created_startup = db_session.scalar(select(Startup).where(Startup.owner_id == founder.id))
    assert created_startup is not None
    assert created_startup.name == "KiteFlow"


def test_ai_onboard_auto_publish_respects_verification_gate_gracefully(
    test_client: TestClient,
    db_session: Session,
    monkeypatch,
):
    monkeypatch.setattr(settings, "REQUIRE_STARTUP_VERIFICATION_TO_PUBLISH", True)
    founder = _create_user_with_cookie(test_client, db_session, "Sam Founder", "sam.onboard@example.com", "founder")
    startup = _create_startup(db_session, founder, name="VerifyTest", slug="verifytest")

    res = test_client.post(
        "/api/founder/campaigns/ai-onboard",
        json={
            "startup_id": str(startup.id),
            "prompt": "Test our web app onboarding and offer a free lifetime license perk.",
            "auto_publish": True,
        },
    )
    assert res.status_code == 201
    data = res.json()
    assert data["published"] is False
    assert data["campaign"]["status"] == CAMPAIGN_STATUS_DRAFT
    assert data["auto_publish_notice"] is not None
    assert "draft" in data["auto_publish_notice"].lower()


def test_ai_onboard_cross_founder_startup_rejected(test_client: TestClient, db_session: Session):
    other_founder = _create_user_with_cookie(test_client, db_session, "Other Founder", "other.f@example.com", "founder")
    other_startup = _create_startup(db_session, other_founder, name="OtherCo", slug="otherco")

    _create_user_with_cookie(test_client, db_session, "Current Founder", "curr.f@example.com", "founder")
    res = test_client.post(
        "/api/founder/campaigns/ai-onboard",
        json={
            "startup_id": str(other_startup.id),
            "prompt": "Attempt to onboard campaign into another founder's startup.",
        },
    )
    assert res.status_code == 404

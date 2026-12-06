"""Unit & Integration Tests for TryLo Release Gate, Fix-Verify Runner, and Embeddable Widget."""

import uuid
from sqlalchemy import select
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import create_access_token, hash_password
from app.models.campaign import Campaign, CAMPAIGN_STATUS_PUBLISHED
from app.models.feedback import FeedbackStatusHistory, FeedbackSubmission
from app.models.startup import Startup
from app.models.task_progress import CampaignTaskProgress
from app.models.user import User


def _create_user_cookie(client: TestClient, db: Session, email: str, role: str, name: str = "User") -> User:
    user = User(
        full_name=name,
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


def _seed_campaign(
    db: Session,
    founder: User,
    product_url: str | None = "https://sandboxshop.example.com",
) -> Campaign:
    startup = Startup(
        owner_id=founder.id,
        name="SandboxShop",
        slug=f"sandboxshop-{founder.id.hex[:6]}",
        website_url=product_url or "https://sandboxshop.example.com",
    )
    db.add(startup)
    db.flush()

    campaign = Campaign(
        startup_id=startup.id,
        title="SandboxShop Checkout Beta",
        slug=f"sandboxshop-beta-{founder.id.hex[:6]}",
        summary="Test catalog filtering and checkout",
        description="End-to-end beta campaign for Release Gate & Widget tests.",
        product_type="Web App",
        product_url=product_url,
        access_instructions="Use sandbox credentials",
        testing_tasks=[
            {"id": "t-1", "title": "Explore Product Catalog", "is_required": True, "order": 1},
            {"id": "t-2", "title": "Complete Checkout Payment", "is_required": True, "order": 2},
        ],
        target_audience={"skills": ["QA Testing"], "devices": ["Web Browser"]},
        max_testers=20,
        reward_type="monetary",
        reward_amount=25,
        reward_currency="USD",
        status=CAMPAIGN_STATUS_PUBLISHED,
    )
    db.add(campaign)
    db.commit()
    db.refresh(campaign)
    return campaign


def test_release_gate_blocks_critical_bug_and_passes_when_resolved(
    test_client: TestClient,
    db_session: Session,
):
    founder = _create_user_cookie(test_client, db_session, "gate-founder@trylo.dev", "founder", "Gate Founder")
    tester = User(
        full_name="Gate Tester",
        email="gate-tester@trylo.dev",
        password_hash=hash_password("SecurePass123!"),
        role="tester",
        is_active=True,
    )
    db_session.add(tester)
    db_session.commit()
    db_session.refresh(tester)

    campaign = _seed_campaign(db_session, founder)

    bug = FeedbackSubmission(
        campaign_id=campaign.id,
        tester_id=tester.id,
        task_id="t-2",
        feedback_type="bug_report",
        title="Payment confirmation returns HTTP 500",
        description="Submitting order throws unhandled 500 error.",
        reproduction_steps="1. Open /checkout\n2. Click Confirm Order",
        expected_behavior="Order confirmation displays receipt.",
        actual_behavior="Server returns HTTP 500.",
        severity="critical",
        status="submitted",
    )
    db_session.add(bug)
    db_session.commit()

    # 1. Founder release-gate endpoint reports blocked
    res = test_client.get(f"/api/founder/campaigns/{campaign.id}/release-gate")
    assert res.status_code == 200
    gate = res.json()
    assert gate["gate_status"] == "blocked"
    assert gate["passed"] is False
    assert gate["counts"]["open_critical"] == 1
    assert len(gate["blockers"]) == 1
    assert gate["gate_token"]
    assert "trylo-release-gate" in gate["github_action_yaml"].lower() or "release-gate" in gate["github_action_yaml"]

    gate_token = gate["gate_token"]

    # 2. Invalid token rejected with 403
    bad_ci = test_client.get(f"/api/release-gate/{campaign.id}/status?token=invalid-token-1234")
    assert bad_ci.status_code == 403

    # 3. Strict CI mode returns HTTP 412 while blocked
    strict_ci = test_client.get(f"/api/release-gate/{campaign.id}/status?token={gate_token}&strict=true")
    assert strict_ci.status_code == 412
    assert strict_ci.json()["gate_status"] == "blocked"

    # 4. Badge SVG endpoint returns valid SVG
    badge_res = test_client.get(f"/api/release-gate/{campaign.id}/badge.svg?token={gate_token}")
    assert badge_res.status_code == 200
    assert badge_res.headers["content-type"].startswith("image/svg+xml")
    assert "<svg" in badge_res.text
    assert "TryLo Gate" in badge_res.text

    # 5. Resolve bug and complete required testing tasks -> gate passes cleanly
    bug.status = "resolved"
    db_session.add(CampaignTaskProgress(campaign_id=campaign.id, tester_id=tester.id, task_id="t-1", status="completed"))
    db_session.add(CampaignTaskProgress(campaign_id=campaign.id, tester_id=tester.id, task_id="t-2", status="completed"))
    db_session.commit()

    pass_ci = test_client.get(f"/api/release-gate/{campaign.id}/status?token={gate_token}&strict=true")
    assert pass_ci.status_code == 200
    pass_data = pass_ci.json()
    assert pass_data["gate_status"] == "pass"
    assert pass_data["passed"] is True
    assert pass_data["counts"]["open_critical"] == 0
    assert pass_data["counts"]["task_coverage_pct"] == 100.0


def test_fix_verify_runner_resolves_retest_and_enforces_ssrf(
    test_client: TestClient,
    db_session: Session,
):
    founder = _create_user_cookie(test_client, db_session, "verify-founder@trylo.dev", "founder", "Verify Founder")
    tester = User(
        full_name="Verify Tester",
        email="verify-tester@trylo.dev",
        password_hash=hash_password("SecurePass123!"),
        role="tester",
        is_active=True,
    )
    db_session.add(tester)
    db_session.commit()
    db_session.refresh(tester)

    # Use product_url=None so deterministic sandbox verification runs cleanly offline
    campaign = _seed_campaign(db_session, founder, product_url=None)

    bug = FeedbackSubmission(
        campaign_id=campaign.id,
        tester_id=tester.id,
        task_id="t-2",
        feedback_type="bug_report",
        title="Checkout coupon crashes cart state",
        description="Applying expired coupon breaks total calculation.",
        reproduction_steps="1. Open /cart\n2. Apply EXPIRED50\n3. Click Update",
        expected_behavior="Validation banner shows coupon expired.",
        actual_behavior="Cart total becomes NaN.",
        severity="high",
        status="needs_retest",
    )
    db_session.add(bug)
    db_session.commit()
    db_session.refresh(bug)

    # 1. Loopback target URL must be rejected by SSRF guard
    ssrf_res = test_client.post(
        f"/api/founder/feedback/{bug.id}/verify-fix",
        json={"target_url": "http://127.0.0.1:8080/cart", "mark_resolved_on_pass": True},
    )
    assert ssrf_res.status_code == 400

    # 2. Deterministic sandbox Fix-Verify passes and auto-resolves bug when mark_resolved_on_pass=True
    verify_res = test_client.post(
        f"/api/founder/feedback/{bug.id}/verify-fix",
        json={"target_url": None, "mark_resolved_on_pass": True},
    )
    assert verify_res.status_code == 200
    payload = verify_res.json()
    assert payload["verified_fixed"] is True
    assert payload["verdict"] == "verified_fixed"
    assert payload["checks_passed"] == payload["checks_total"]
    assert payload["feedback_status"] == "resolved"
    assert payload["status_updated"] is True

    # Verify FeedbackStatusHistory was recorded
    history = db_session.scalar(
        select(FeedbackStatusHistory).where(FeedbackStatusHistory.feedback_id == bug.id)
    )
    assert history is not None
    assert history.previous_status == "needs_retest"
    assert history.new_status == "resolved"


def test_embeddable_widget_script_snippet_and_bug_submission(
    test_client: TestClient,
    db_session: Session,
):
    founder = _create_user_cookie(test_client, db_session, "widget-founder@trylo.dev", "founder", "Widget Founder")
    campaign = _seed_campaign(db_session, founder)

    # 1. Public JS bundle is served with application/javascript
    js_res = test_client.get("/api/widget/trylo-widget.js")
    assert js_res.status_code == 200
    assert "javascript" in js_res.headers["content-type"]
    assert "__tryloWidgetLoaded" in js_res.text

    # 2. Founder snippet endpoint returns <script> tag and tokenized sandbox URL
    snip_res = test_client.get(f"/api/founder/campaigns/{campaign.id}/widget-snippet")
    assert snip_res.status_code == 200
    snip = snip_res.json()
    assert "<script" in snip["script_tag"]
    assert snip["widget_token"]
    assert str(campaign.id) in snip["sandbox_path"]

    widget_token = snip["widget_token"]

    # 3. Widget config endpoint rejects invalid token and accepts valid token
    bad_cfg = test_client.get(f"/api/widget/campaigns/{campaign.id}/config?token=invalid-token")
    assert bad_cfg.status_code == 403

    cfg_res = test_client.get(f"/api/widget/campaigns/{campaign.id}/config?token={widget_token}")
    assert cfg_res.status_code == 200
    cfg = cfg_res.json()
    assert cfg["campaign_title"] == campaign.title
    assert len(cfg["testing_tasks"]) == 2

    # 4. Submitting widget bug creates FeedbackSubmission with capture telemetry and updates Release Gate
    submit_res = test_client.post(
        f"/api/widget/campaigns/{campaign.id}/submit?token={widget_token}",
        json={
            "title": "Pay Now button fails with HTTP 500",
            "description": "Clicking Pay Now on checkout throws unhandled payment error.",
            "severity": "critical",
            "task_id": "t-2",
            "route_url": "https://staging.sandboxshop.dev/checkout",
            "clicked_selector": "#trylo-pay-btn",
            "viewport": "1440x900",
            "console_errors": ["TypeError: Cannot read properties of null (reading 'token')"],
            "network_failures": [{"url": "/api/payments/charge", "status": 500}],
            "breadcrumbs": ["Click button#apply-coupon", "Click button#trylo-pay-btn"],
        },
    )
    assert submit_res.status_code == 201
    created = submit_res.json()
    assert created["severity"] == "critical"
    assert created["status"] == "submitted"

    stored = db_session.scalar(
        select(FeedbackSubmission).where(FeedbackSubmission.id == uuid.UUID(created["feedback_id"]))
    )
    assert stored is not None
    assert stored.device_info["capture_source"] == "embeddable_widget"
    assert stored.device_info["clicked_selector"] == "#trylo-pay-btn"
    assert stored.device_info["network_failures"][0]["status"] == 500

    # Release Gate should now reflect the newly captured critical bug
    gate_res = test_client.get(f"/api/founder/campaigns/{campaign.id}/release-gate")
    assert gate_res.status_code == 200
    assert gate_res.json()["gate_status"] == "blocked"
    assert gate_res.json()["counts"]["open_critical"] == 1

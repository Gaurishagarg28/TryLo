"""Unit & Integration Tests for TryLo Shadow-Twin Behavioral App Graph & Autonomous Bug Reproducer."""

import uuid
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import create_access_token, hash_password
from app.models.campaign import Campaign, CAMPAIGN_STATUS_PUBLISHED
from app.models.feedback import FeedbackSubmission
from app.models.startup import Startup
from app.models.task_progress import CampaignTaskProgress
from app.models.user import User
from app.services.shadow_twin_engine import (
    _simhash_distance,
    compute_dom_simhash,
    validate_crawl_target_url,
)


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


def _seed_campaign_with_telemetry(db: Session, founder: User, tester: User):
    startup = Startup(
        owner_id=founder.id,
        name="ShadowShop",
        slug=f"shadowshop-{founder.id.hex[:6]}",
        website_url="https://shadowshop.example.com",
    )
    db.add(startup)
    db.flush()

    campaign = Campaign(
        startup_id=startup.id,
        title="ShadowShop Checkout Beta",
        slug="shadowshop-checkout-beta",
        summary="Test catalog filtering and checkout",
        description="End-to-end beta test of ShadowShop.",
        product_type="Web App",
        product_url="https://shadowshop.example.com",
        access_instructions="Use sandbox credentials",
        testing_tasks=[
            {"id": "t-1", "title": "Explore Product Catalog", "is_required": True, "order": 1},
            {"id": "t-2", "title": "Complete Checkout Payment", "is_required": True, "order": 2},
            {"id": "t-3", "title": "Export Order Analytics", "is_required": False, "order": 3},
        ],
        target_audience={"skills": ["QA Testing"], "devices": ["Web Browser"]},
        max_testers=20,
        reward_type="monetary",
        reward_amount=25,
        reward_currency="USD",
        status=CAMPAIGN_STATUS_PUBLISHED,
    )
    db.add(campaign)
    db.flush()

    progress = CampaignTaskProgress(
        campaign_id=campaign.id,
        tester_id=tester.id,
        task_id="t-1",
        status="completed",
    )
    db.add(progress)

    feedback = FeedbackSubmission(
        campaign_id=campaign.id,
        tester_id=tester.id,
        task_id="t-2",
        feedback_type="bug_report",
        title="Checkout throws 500 error on promo code apply",
        description="Applying discount code triggers unhandled server exception.",
        reproduction_steps="1. Open /checkout\n2. Enter promo code SAVE20\n3. Click Apply & Pay",
        expected_behavior="Discount applies and checkout proceeds cleanly.",
        actual_behavior="Server returns HTTP 500 and spinner hangs indefinitely.",
        severity="critical",
        status="submitted",
        device_info={"os": "Windows 11", "browser": "Chrome"},
    )
    db.add(feedback)
    db.commit()
    db.refresh(campaign)
    db.refresh(feedback)
    return startup, campaign, feedback


def test_ssrf_guard_blocks_internal_and_metadata_urls():
    unsafe_urls = [
        "http://169.254.169.254/latest/meta-data",
        "http://127.0.0.1:8000/admin",
        "http://10.0.0.12/internal",
        "http://192.168.1.50/router",
        "http://localhost:5174",
        "ftp://files.example.com/archive",
        "javascript:alert(1)",
    ]
    for bad in unsafe_urls:
        with pytest.raises(ValueError):
            validate_crawl_target_url(bad)


def test_dom_simhash_collapses_dynamic_pages_and_separates_layouts():
    page_a = "<html><body><main><h1>Product #101</h1><p>Price $19</p><button>Buy</button></main></body></html>"
    page_b = "<html><body><main><h1>Product #994</h1><p>Price $89</p><button>Buy</button></main></body></html>"
    page_different = (
        "<html><body><nav><a href='/a'>A</a><a href='/b'>B</a></nav>"
        "<form><input type='email'/><input type='password'/><button>Login</button></form></body></html>"
    )

    hash_a, meta_a = compute_dom_simhash(page_a)
    hash_b, _ = compute_dom_simhash(page_b)
    hash_diff, _ = compute_dom_simhash(page_different)

    assert _simhash_distance(hash_a, hash_b) == 0
    assert _simhash_distance(hash_a, hash_diff) > 3
    assert meta_a["interactive_elements"] >= 1


def test_shadow_twin_auth_and_cross_founder_isolation(test_client: TestClient, db_session: Session):
    fake_id = uuid.uuid4()
    assert test_client.get(f"/api/founder/campaigns/{fake_id}/shadow-twin").status_code == 401

    tester = _create_user_cookie(test_client, db_session, "t.shadow@example.com", "tester", "Tester")
    assert test_client.get(f"/api/founder/campaigns/{fake_id}/shadow-twin").status_code == 403

    founder_a = _create_user_cookie(test_client, db_session, "fa.shadow@example.com", "founder", "Founder A")
    _, camp_a, fb_a = _seed_campaign_with_telemetry(db_session, founder_a, tester)

    _create_user_cookie(test_client, db_session, "fb.shadow@example.com", "founder", "Founder B")
    assert test_client.get(f"/api/founder/campaigns/{camp_a.id}/shadow-twin").status_code == 404
    assert test_client.post(f"/api/founder/feedback/{fb_a.id}/shadow-reproduce", json={}).status_code == 404


def test_shadow_twin_graph_fusion_and_divergence_alerts(test_client: TestClient, db_session: Session):
    tester = _create_user_cookie(test_client, db_session, "t2.shadow@example.com", "tester", "Tester Two")
    founder = _create_user_cookie(test_client, db_session, "f2.shadow@example.com", "founder", "Founder Two")
    _, campaign, _ = _seed_campaign_with_telemetry(db_session, founder, tester)

    res = test_client.get(f"/api/founder/campaigns/{campaign.id}/shadow-twin")
    assert res.status_code == 200
    data = res.json()

    assert data["campaign_id"] == str(campaign.id)
    assert len(data["nodes"]) >= 4
    assert len(data["edges"]) >= 3

    metrics = data["coverage_metrics"]
    assert metrics["unexplored_blind_spots"] >= 1
    assert metrics["human_explored_count"] >= 1
    assert len(metrics["divergence_alerts"]) >= 1
    assert any(n["bug_count"] >= 1 for n in data["nodes"])


def test_shadow_twin_live_crawl_and_ssrf_rejection(test_client: TestClient, db_session: Session, monkeypatch):
    from app.services import shadow_twin_engine

    tester = _create_user_cookie(test_client, db_session, "t3.shadow@example.com", "tester", "Tester Three")
    founder = _create_user_cookie(test_client, db_session, "f3.shadow@example.com", "founder", "Founder Three")
    _, campaign, _ = _seed_campaign_with_telemetry(db_session, founder, tester)

    # SSRF target must return HTTP 400
    ssrf_res = test_client.post(
        f"/api/founder/campaigns/{campaign.id}/shadow-twin/crawl",
        json={"target_url": "http://169.254.169.254/latest/meta-data", "swarm_intensity": "quick"},
    )
    assert ssrf_res.status_code == 400
    assert "SSRF Guard" in ssrf_res.json()["detail"]

    # Mock live HTTP client + DNS check for deterministic crawl test
    monkeypatch.setattr(shadow_twin_engine, "validate_crawl_target_url", lambda url: url)

    class _MockResp:
        def __init__(self, status_code: int, text: str):
            self.status_code = status_code
            self.text = text
            self.headers = {"content-type": "text/html"}

    class _MockClient:
        def __init__(self, *args, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def get(self, url: str):
            if url.endswith("/item/1"):
                return _MockResp(200, "<html><title>Item</title><body><main><h1>Item 1</h1><button>Buy</button></main></body></html>")
            if url.endswith("/item/2"):
                return _MockResp(200, "<html><title>Item</title><body><main><h1>Item 2</h1><button>Buy</button></main></body></html>")
            if url.endswith("/checkout"):
                return _MockResp(500, "<html><title>Error</title><body><p>500 Internal Server Error</p></body></html>")
            return _MockResp(
                200,
                "<html><title>Home</title><body><nav><a href='/item/1'>Item 1</a><a href='/item/2'>Item 2</a><a href='/checkout'>Checkout</a></nav></body></html>",
            )

    monkeypatch.setattr(shadow_twin_engine.httpx, "Client", _MockClient)

    crawl_res = test_client.post(
        f"/api/founder/campaigns/{campaign.id}/shadow-twin/crawl",
        json={"target_url": "https://shadowshop.example.com", "swarm_intensity": "deep"},
    )
    assert crawl_res.status_code == 200
    crawled = crawl_res.json()

    # /item/1 and /item/2 should collapse into a single canonical state node via SimHash!
    item_nodes = [n for n in crawled["nodes"] if n["route"].startswith("/item/")]
    assert len(item_nodes) == 1
    assert any("Collapsed" in log["status"] for log in crawled["swarm_logs"])
    assert any(n["route"] == "/checkout" and n["status_code"] == 500 for n in crawled["nodes"])


def test_shadow_twin_bug_reproduction_flow(test_client: TestClient, db_session: Session):
    tester = _create_user_cookie(test_client, db_session, "t4.shadow@example.com", "tester", "Tester Four")
    founder = _create_user_cookie(test_client, db_session, "f4.shadow@example.com", "founder", "Founder Four")
    _, campaign, feedback = _seed_campaign_with_telemetry(db_session, founder, tester)

    # Initially no reproduction stored
    init_status = test_client.get(f"/api/founder/feedback/{feedback.id}/shadow-reproduce")
    assert init_status.status_code == 200
    assert init_status.json()["has_reproduction"] is False

    # Seed graph first, then reproduce bug
    test_client.get(f"/api/founder/campaigns/{campaign.id}/shadow-twin")
    repro_res = test_client.post(f"/api/founder/feedback/{feedback.id}/shadow-reproduce", json={})
    assert repro_res.status_code == 201
    repro = repro_res.json()

    assert repro["reproducible"] is True
    assert repro["repro_status"] == "reproduced"
    assert repro["confidence_score"] >= 70
    assert repro["escrow_recommendation"] == "unlock_payout"
    assert repro["matched_node_id"] is not None
    assert len(repro["step_trace"]) == 3
    assert repro["step_trace"][-1]["status"] == "fail"

    # Subsequent GET returns persisted reproduction
    after_status = test_client.get(f"/api/founder/feedback/{feedback.id}/shadow-reproduce")
    assert after_status.status_code == 200
    assert after_status.json()["has_reproduction"] is True
    assert after_status.json()["reproduction"]["id"] == repro["id"]

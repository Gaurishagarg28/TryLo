"""Unit & Integration Tests for TryLo Tester Suggestions to Founders."""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import create_access_token, hash_password
from app.models.campaign import Campaign, CAMPAIGN_STATUS_DRAFT, CAMPAIGN_STATUS_PUBLISHED
from app.models.startup import Startup
from app.models.user import User


def _login_user(client: TestClient, db: Session, email: str, role: str, name: str) -> User:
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


def _seed_campaigns(db: Session, founder: User) -> tuple[Campaign, Campaign]:
    startup = Startup(
        owner_id=founder.id,
        name="IdeaFlow",
        slug=f"ideaflow-{founder.id.hex[:6]}",
        website_url="https://ideaflow.example.com",
    )
    db.add(startup)
    db.flush()

    published = Campaign(
        startup_id=startup.id,
        title="IdeaFlow V1 Beta",
        slug=f"ideaflow-v1-{founder.id.hex[:6]}",
        summary="Public beta campaign",
        description="End-to-end beta testing.",
        product_type="Web App",
        status=CAMPAIGN_STATUS_PUBLISHED,
    )
    draft = Campaign(
        startup_id=startup.id,
        title="IdeaFlow Internal Draft",
        slug=f"ideaflow-draft-{founder.id.hex[:6]}",
        summary="Unpublished draft campaign",
        description="Draft only.",
        product_type="Web App",
        status=CAMPAIGN_STATUS_DRAFT,
    )
    db.add(published)
    db.add(draft)
    db.commit()
    db.refresh(published)
    db.refresh(draft)
    return published, draft


def test_tester_suggestion_lifecycle_and_founder_review(
    test_client: TestClient,
    db_session: Session,
):
    founder = _login_user(test_client, db_session, "founder-sugg@trylo.dev", "founder", "Founder One")
    other_founder = _login_user(test_client, db_session, "other-founder@trylo.dev", "founder", "Other Founder")
    published, draft = _seed_campaigns(db_session, founder)

    tester = _login_user(test_client, db_session, "tester-sugg@trylo.dev", "tester", "Tester One")

    # 1. Tester lists campaigns available for suggestions (draft is excluded)
    camp_res = test_client.get("/api/tester/suggestions/campaigns")
    assert camp_res.status_code == 200
    camp_ids = [c["campaign_id"] for c in camp_res.json()]
    assert str(published.id) in camp_ids
    assert str(draft.id) not in camp_ids

    # 2. Submitting to unpublished draft campaign without enrollment is forbidden
    draft_res = test_client.post(
        "/api/tester/suggestions",
        json={
            "campaign_id": str(draft.id),
            "category": "onboarding",
            "impact_level": "high",
            "title": "Add quickstart wizard",
            "suggestion_body": "Please add a guided checklist for first login.",
        },
    )
    assert draft_res.status_code == 403

    # 3. Tester submits valid suggestion on published campaign
    create_res = test_client.post(
        "/api/tester/suggestions",
        json={
            "campaign_id": str(published.id),
            "category": "ux_improvement",
            "impact_level": "high",
            "title": "Add keyboard shortcut Ctrl+K for command palette",
            "suggestion_body": "Power users can jump between campaigns without clicking back.",
            "expected_benefit": "Cuts navigation steps during repeated QA sessions.",
        },
    )
    assert create_res.status_code == 201
    created = create_res.json()
    assert created["status"] == "submitted"
    assert created["tester_name"] == "Tester One"
    assert created["campaign_title"] == "IdeaFlow V1 Beta"
    suggestion_id = created["id"]

    # 4. Tester views their sent suggestions
    my_res = test_client.get("/api/tester/suggestions")
    assert my_res.status_code == 200
    assert my_res.json()["total"] == 1
    assert my_res.json()["stats"]["submitted"] == 1

    # 5. Another founder cannot see or review IdeaFlow's suggestions
    other_token = create_access_token(user_id=other_founder.id, role="founder")
    test_client.cookies.set(settings.COOKIE_NAME, other_token)
    other_list = test_client.get("/api/founder/suggestions")
    assert other_list.status_code == 200
    assert other_list.json()["total"] == 0

    other_patch = test_client.patch(
        f"/api/founder/suggestions/{suggestion_id}",
        json={"status": "planned", "founder_reply": "Unauthorized"},
    )
    assert other_patch.status_code == 404

    # 6. Owning founder reviews, endorses, marks Planned, and replies
    founder_token = create_access_token(user_id=founder.id, role="founder")
    test_client.cookies.set(settings.COOKIE_NAME, founder_token)

    f_list = test_client.get(f"/api/founder/suggestions?campaign_id={published.id}&search=Ctrl%2BK")
    assert f_list.status_code == 200
    assert f_list.json()["total"] == 1

    patch_res = test_client.patch(
        f"/api/founder/suggestions/{suggestion_id}",
        json={
            "status": "planned",
            "founder_reply": "Great idea — scheduled for our next release sprint.",
            "is_endorsed_by_founder": True,
        },
    )
    assert patch_res.status_code == 200
    updated = patch_res.json()
    assert updated["status"] == "planned"
    assert updated["is_endorsed_by_founder"] is True
    assert updated["founder_reply"] == "Great idea — scheduled for our next release sprint."
    assert updated["founder_replied_at"] is not None

    # 7. Tester immediately sees the founder reply and updated status
    tester_token = create_access_token(user_id=tester.id, role="tester")
    test_client.cookies.set(settings.COOKIE_NAME, tester_token)
    final_tester_view = test_client.get("/api/tester/suggestions")
    assert final_tester_view.status_code == 200
    data = final_tester_view.json()
    assert data["stats"]["planned"] == 1
    assert data["items"][0]["founder_reply"] == "Great idea — scheduled for our next release sprint."
    assert data["items"][0]["is_endorsed_by_founder"] is True

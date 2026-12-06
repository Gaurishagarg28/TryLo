"""Automated tests for Soft Overdue Handling on tester campaign tasks."""

import uuid
from datetime import datetime, timedelta, timezone
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.application import CampaignApplication, APPLICATION_STATUS_ACCEPTED
from app.models.campaign import Campaign, CAMPAIGN_STATUS_PUBLISHED
from tests.test_tester_tasks_and_feedback import (
    authenticate_client,
    seed_test_startup,
    seed_test_user,
    seed_tester_with_profile,
)


def _seed_accepted_campaign(
    db: Session,
    *,
    testing_end_date: datetime,
    title: str = "Overdue Campaign Test",
):
    founder = seed_test_user(
        db,
        "Founder One",
        f"founder_{uuid.uuid4().hex[:6]}@example.com",
        "founder",
    )
    startup = seed_test_startup(db, founder, "BetaCorp", f"betacorp-{uuid.uuid4().hex[:6]}")
    now = datetime.now(timezone.utc)
    campaign = Campaign(
        startup_id=startup.id,
        title=title,
        slug=f"camp-{uuid.uuid4().hex[:6]}",
        summary="Overdue validation campaign",
        description="Verify soft overdue flags.",
        product_type="Web App",
        product_url="https://example.com",
        access_instructions="Use beta test account",
        testing_tasks=[
            {"id": "t1", "title": "First Flow", "is_required": True, "order": 1},
            {"id": "t2", "title": "Second Flow", "is_required": True, "order": 2},
        ],
        screening_questions=[],
        target_audience={"experience_level": "Intermediate", "devices": ["Desktop / Mac"]},
        max_testers=5,
        status=CAMPAIGN_STATUS_PUBLISHED,
        published_at=now - timedelta(days=10),
        testing_start_date=now - timedelta(days=9),
        testing_end_date=testing_end_date,
        created_at=now - timedelta(days=10),
    )
    db.add(campaign)
    db.commit()
    db.refresh(campaign)

    tester = seed_tester_with_profile(
        db,
        "Tester Two",
        f"tester_{uuid.uuid4().hex[:6]}@example.com",
    )
    app_row = CampaignApplication(
        id=uuid.uuid4(),
        campaign_id=campaign.id,
        tester_id=tester.id,
        status=APPLICATION_STATUS_ACCEPTED,
        screening_answers={},
    )
    db.add(app_row)
    db.commit()

    return campaign, tester


def test_soft_overdue_flags_and_late_completion(test_client: TestClient, db_session: Session):
    """Tasks past testing_end_date are flagged overdue but remain completable and marked submitted_late."""
    past_deadline = datetime.now(timezone.utc) - timedelta(days=2)
    campaign, tester = _seed_accepted_campaign(db_session, testing_end_date=past_deadline)
    authenticate_client(test_client, tester)

    # 1. Both tasks start overdue on GET /tasks and /tester/tasks
    res = test_client.get(f"/api/campaigns/{campaign.id}/tasks")
    assert res.status_code == 200
    body = res.json()
    assert body["is_overdue"] is True
    assert body["overdue_tasks_count"] == 2
    assert [t["is_overdue"] for t in body["tasks"]] == [True, True]
    assert [t["submitted_late"] for t in body["tasks"]] == [False, False]

    list_res = test_client.get("/api/tester/tasks")
    assert list_res.status_code == 200
    items = list_res.json()["items"]
    assert len(items) == 1
    assert items[0]["is_overdue"] is True
    assert items[0]["overdue_tasks_count"] == 2

    # 2. Moving t2 to in_progress keeps it overdue
    prog_res = test_client.put(
        f"/api/campaigns/{campaign.id}/tasks/t2/progress",
        json={"status": "in_progress", "completion_note": "Working past deadline"},
    )
    assert prog_res.status_code == 200
    assert prog_res.json()["submitted_late"] is False

    # 3. Completing t1 succeeds (soft overdue) and marks submitted_late=True
    done_t1 = test_client.put(
        f"/api/campaigns/{campaign.id}/tasks/t1/progress",
        json={"status": "completed", "completion_note": "Completed after deadline"},
    )
    assert done_t1.status_code == 200
    assert done_t1.json()["status"] == "completed"
    assert done_t1.json()["submitted_late"] is True

    res_after_t1 = test_client.get(f"/api/campaigns/{campaign.id}/tasks").json()
    assert res_after_t1["is_overdue"] is True
    assert res_after_t1["overdue_tasks_count"] == 1
    by_id = {t["id"]: t for t in res_after_t1["tasks"]}
    assert by_id["t1"]["is_overdue"] is False
    assert by_id["t1"]["submitted_late"] is True
    assert by_id["t2"]["is_overdue"] is True
    assert by_id["t2"]["submitted_late"] is False

    # 4. Completing t2 clears campaign-level is_overdue while preserving submitted_late
    done_t2 = test_client.put(
        f"/api/campaigns/{campaign.id}/tasks/t2/progress",
        json={"status": "completed"},
    )
    assert done_t2.status_code == 200
    assert done_t2.json()["submitted_late"] is True

    res_all_done = test_client.get(f"/api/campaigns/{campaign.id}/tasks").json()
    assert res_all_done["is_overdue"] is False
    assert res_all_done["overdue_tasks_count"] == 0
    assert all(t["submitted_late"] is True for t in res_all_done["tasks"])

    list_all_done = test_client.get("/api/tester/tasks").json()["items"][0]
    assert list_all_done["assignment_status"] == "completed"
    assert list_all_done["is_overdue"] is False
    assert list_all_done["overdue_tasks_count"] == 0


def test_active_campaign_before_deadline_not_overdue(test_client: TestClient, db_session: Session):
    """Tasks completed before testing_end_date are neither overdue nor submitted_late."""
    future_deadline = datetime.now(timezone.utc) + timedelta(days=5)
    campaign, tester = _seed_accepted_campaign(db_session, testing_end_date=future_deadline)
    authenticate_client(test_client, tester)

    res = test_client.get(f"/api/campaigns/{campaign.id}/tasks").json()
    assert res["is_overdue"] is False
    assert res["overdue_tasks_count"] == 0
    assert all(t["is_overdue"] is False for t in res["tasks"])

    done = test_client.put(
        f"/api/campaigns/{campaign.id}/tasks/t1/progress",
        json={"status": "completed"},
    )
    assert done.status_code == 200
    assert done.json()["submitted_late"] is False

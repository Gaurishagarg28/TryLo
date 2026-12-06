"""Unit tests for TryLo User Journey Funnel & Drop-Off Analysis."""

import uuid
from app.models.feedback import FeedbackSubmission
from app.services.ai_funnel import reconstruct_user_journey_funnel


def make_submission(
    title: str,
    desc: str,
    severity: str = "medium",
    status: str = "submitted",
) -> FeedbackSubmission:
    sub = FeedbackSubmission()
    sub.id = uuid.uuid4()
    sub.campaign_id = uuid.uuid4()
    sub.tester_id = uuid.uuid4()
    sub.title = title
    sub.description = desc
    sub.severity = severity
    sub.status = status
    sub.feedback_type = "bug_report"
    return sub


def test_reconstruct_user_journey_funnel_empty_is_healthy():
    res = reconstruct_user_journey_funnel(submissions=[], campaign_title="Empty Beta")
    assert res["overall_funnel_efficiency_score"] == 100
    assert res["total_testers_evaluated"] == 0
    assert res["critical_drop_off_stage"] == "None (Balanced Flow)"
    assert len(res["stages"]) == 5
    assert all(s["status"] == "healthy" for s in res["stages"])


def test_reconstruct_user_journey_funnel_with_checkout_critical_bottleneck():
    subs = [
        make_submission("Checkout payment modal spins forever", "Cannot enter credit card", "critical"),
        make_submission("Stripe webhook 500 error on charge", "Payment failure", "high"),
        make_submission("Minor padding issue on landing page hero", "CSS spacing", "low"),
        make_submission("Already resolved onboarding issue", "Setup wizard fixed", "critical", status="resolved"),
    ]

    res = reconstruct_user_journey_funnel(submissions=subs, campaign_title="SaaS Checkout Beta")
    assert len(res["stages"]) == 5
    assert res["total_testers_evaluated"] == 4
    onboarding_stage = next(s for s in res["stages"] if s["stage_id"] == "onboarding")
    assert onboarding_stage["reported_defects_count"] == 0
    assert onboarding_stage["status"] == "healthy"

    checkout_stage = next(s for s in res["stages"] if s["stage_id"] == "checkout")
    assert checkout_stage["status"] == "critical_bottleneck"
    assert checkout_stage["reported_defects_count"] == 2
    assert "Monetization & Checkout" in res["critical_drop_off_stage"]
    assert "bottleneck" in res["executive_funnel_takeaway"].lower()

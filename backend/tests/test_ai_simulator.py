"""Tests for TryLo Launch Readiness & Impact Simulator Service."""

import uuid
from app.models.feedback import FeedbackSubmission
from app.services.ai_simulator import simulate_launch_readiness_and_roi


def make_dummy_sub(
    title: str,
    severity: str = "medium",
    status: str = "submitted",
) -> FeedbackSubmission:
    sub = FeedbackSubmission()
    sub.id = uuid.uuid4()
    sub.title = title
    sub.severity = severity
    sub.status = status
    return sub


def test_simulate_empty_submissions():
    res = simulate_launch_readiness_and_roi(submissions=[], simulated_resolved_ids=[])
    assert res["baseline_readiness_score"] == 100
    assert res["protected_revenue_monthly"] == 0
    assert res["baseline_churn_rate_pct"] == 2
    assert res["verdict"] == "READY FOR RELEASE"


def test_simulate_ignores_already_resolved_bugs():
    resolved_crit = make_dummy_sub("Already fixed crash", severity="critical", status="resolved")
    open_med = make_dummy_sub("Minor alignment glitch", severity="medium", status="submitted")

    res = simulate_launch_readiness_and_roi(
        submissions=[resolved_crit, open_med],
        simulated_resolved_ids=[],
        monthly_revenue=10000,
    )
    assert res["total_feedback_count"] == 1
    assert res["baseline_readiness_score"] == 96
    assert res["verdict"] == "READY FOR RELEASE"
    assert res["highest_leverage_next_fix"]["id"] == open_med.id


def test_simulate_what_if_with_scaled_revenue_and_realistic_churn():
    bug1 = make_dummy_sub("Stripe checkout payment crash", severity="critical")
    bug2 = make_dummy_sub("Login form credentials error", severity="high")
    bug3 = make_dummy_sub("Footer spacing misalignment", severity="low")

    subs = [bug1, bug2, bug3]

    base = simulate_launch_readiness_and_roi(
        submissions=subs,
        simulated_resolved_ids=[],
        monthly_revenue=10000,
    )
    # 100 - (25 + 12 + 1) = 62, blocking due to critical bug
    assert base["baseline_readiness_score"] == 62
    assert base["verdict"] == "BLOCKING - DO NOT SHIP"
    # Critical (12%) + High (5%) + Low (0.5%) = 17.5% of 10,000 = 1,750
    assert base["baseline_revenue_risk_monthly"] == 1750
    # 2 + (6 + 3 + 0) = 11% bounded churn risk
    assert base["baseline_churn_rate_pct"] == 11

    sim = simulate_launch_readiness_and_roi(
        submissions=subs,
        simulated_resolved_ids=[bug1.id],
        monthly_revenue=10000,
    )
    assert sim["simulated_resolved_count"] == 1
    assert sim["remaining_open_count"] == 2
    assert sim["simulated_readiness_score"] == 87
    assert sim["verdict"] == "READY FOR RELEASE"
    assert sim["protected_revenue_monthly"] == 1200
    assert sim["churn_reduction_pct"] == 6
    assert sim["highest_leverage_next_fix"]["id"] == bug2.id
    assert sim["highest_leverage_next_fix"]["marginal_readiness_gain"] == 12

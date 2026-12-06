"""TryLo Launch Readiness & Impact What-If Simulator Service.

Enables founders to run interactive What-If release planning simulations:
Toggling open bug resolutions recalculates real-time release readiness,
scalable MRR protection (when baseline MRR is provided), estimated churn risk,
and exact marginal gain for the highest-priority remaining bug.
"""

from typing import Any, Dict, List, Optional, Set
import uuid

from app.models.feedback import FeedbackSubmission


_SEVERITY_WEIGHTS = {
    "critical": {"score": 25, "churn": 6, "mrr_share": 0.12, "fallback_mrr": 2500, "order": 4},
    "high": {"score": 12, "churn": 3, "mrr_share": 0.05, "fallback_mrr": 1000, "order": 3},
    "medium": {"score": 4, "churn": 1, "mrr_share": 0.02, "fallback_mrr": 350, "order": 2},
    "low": {"score": 1, "churn": 0, "mrr_share": 0.005, "fallback_mrr": 100, "order": 1},
}


def _sev_key(sub: FeedbackSubmission) -> str:
    sev = (sub.severity or "medium").lower().strip()
    return sev if sev in _SEVERITY_WEIGHTS else "medium"


def _compute_metrics(
    items: List[FeedbackSubmission],
    monthly_revenue: Optional[float],
) -> Dict[str, int]:
    score_penalty = 0
    churn_risk = 0
    mrr_share = 0.0
    fallback_mrr = 0

    for item in items:
        cfg = _SEVERITY_WEIGHTS[_sev_key(item)]
        score_penalty += cfg["score"]
        churn_risk += cfg["churn"]
        mrr_share += cfg["mrr_share"]
        fallback_mrr += cfg["fallback_mrr"]

    readiness = max(10, min(100, 100 - score_penalty))
    churn_pct = min(35, 2 + churn_risk) if items else 2

    if monthly_revenue is not None:
        mrr_at_risk = int(round(max(0.0, monthly_revenue) * min(0.65, mrr_share)))
    else:
        mrr_at_risk = int(fallback_mrr)

    return {
        "readiness_score": readiness,
        "churn_pct": churn_pct,
        "mrr_risk": mrr_at_risk,
    }


def simulate_launch_readiness_and_roi(
    submissions: List[FeedbackSubmission],
    simulated_resolved_ids: List[uuid.UUID],
    monthly_revenue: Optional[float] = None,
) -> Dict[str, Any]:
    """Recalculate launch readiness, revenue exposure, and churn risk for open bugs."""
    # Only evaluate genuinely unresolved items
    open_items = [
        s for s in submissions if (s.status or "").lower().strip() != "resolved"
    ]
    resolved_set: Set[str] = {str(i) for i in simulated_resolved_ids}
    total_count = len(open_items)

    if total_count == 0:
        return {
            "total_feedback_count": 0,
            "simulated_resolved_count": 0,
            "remaining_open_count": 0,
            "baseline_readiness_score": 100,
            "simulated_readiness_score": 100,
            "readiness_delta": 0,
            "baseline_revenue_risk_monthly": 0,
            "protected_revenue_monthly": 0,
            "remaining_revenue_risk_monthly": 0,
            "baseline_churn_rate_pct": 2,
            "simulated_churn_rate_pct": 2,
            "churn_reduction_pct": 0,
            "verdict": "READY FOR RELEASE",
            "highest_leverage_next_fix": None,
            "open_defects": [],
            "strategic_advice": "No unresolved defects recorded. Release criteria are clear.",
        }

    baseline = _compute_metrics(open_items, monthly_revenue)
    remaining_items = [s for s in open_items if str(s.id) not in resolved_set]
    resolved_count = total_count - len(remaining_items)

    simulated = _compute_metrics(remaining_items, monthly_revenue)
    sim_critical = sum(1 for s in remaining_items if _sev_key(s) == "critical")

    protected_mrr = max(0, baseline["mrr_risk"] - simulated["mrr_risk"])
    churn_reduction = max(0, baseline["churn_pct"] - simulated["churn_pct"])
    readiness_delta = simulated["readiness_score"] - baseline["readiness_score"]

    if sim_critical > 0 or simulated["readiness_score"] < 60:
        verdict = "BLOCKING - DO NOT SHIP"
    elif simulated["readiness_score"] < 80:
        verdict = "PROCEED WITH CAUTION"
    else:
        verdict = "READY FOR RELEASE"

    # Sort open items by severity for consistent prioritization & UI listing
    sorted_open = sorted(
        open_items,
        key=lambda sub: _SEVERITY_WEIGHTS[_sev_key(sub)]["order"],
        reverse=True,
    )
    open_defects_payload = [
        {
            "id": sub.id,
            "title": sub.title,
            "severity": _sev_key(sub),
            "status": sub.status or "submitted",
            "tester_name": (
                sub.tester.full_name
                if getattr(sub, "tester", None) is not None and getattr(sub.tester, "full_name", None)
                else "Beta Tester"
            ),
        }
        for sub in sorted_open[:12]
    ]

    highest_leverage: Optional[Dict[str, Any]] = None
    if remaining_items:
        top_remaining = sorted(
            remaining_items,
            key=lambda sub: _SEVERITY_WEIGHTS[_sev_key(sub)]["order"],
            reverse=True,
        )[0]
        after_fixing_top = [s for s in remaining_items if s.id != top_remaining.id]
        after_metrics = _compute_metrics(after_fixing_top, monthly_revenue)

        highest_leverage = {
            "id": top_remaining.id,
            "title": top_remaining.title,
            "severity": _sev_key(top_remaining),
            "marginal_readiness_gain": max(
                0, after_metrics["readiness_score"] - simulated["readiness_score"]
            ),
            "marginal_mrr_protection": max(
                0, simulated["mrr_risk"] - after_metrics["mrr_risk"]
            ),
            "marginal_churn_reduction_pct": max(
                0, simulated["churn_pct"] - after_metrics["churn_pct"]
            ),
        }

    if resolved_count == 0:
        advice = (
            f"{total_count} open bug(s) in scope ({sim_critical} critical). "
            f"Toggle fixes below to recalculate readiness and risk exposure."
        )
    elif sim_critical == 0 and simulated["readiness_score"] >= 80:
        advice = (
            f"Resolving these {resolved_count} item(s) clears critical blockers and raises readiness to "
            f"{simulated['readiness_score']}/100."
        )
    else:
        advice = (
            f"{resolved_count} simulated resolution(s) applied; {sim_critical} critical blocker(s) and "
            f"{len(remaining_items)} total issue(s) remain open."
        )

    return {
        "total_feedback_count": total_count,
        "simulated_resolved_count": resolved_count,
        "remaining_open_count": len(remaining_items),
        "baseline_readiness_score": baseline["readiness_score"],
        "simulated_readiness_score": simulated["readiness_score"],
        "readiness_delta": readiness_delta,
        "baseline_revenue_risk_monthly": baseline["mrr_risk"],
        "protected_revenue_monthly": protected_mrr,
        "remaining_revenue_risk_monthly": simulated["mrr_risk"],
        "baseline_churn_rate_pct": baseline["churn_pct"],
        "simulated_churn_rate_pct": simulated["churn_pct"],
        "churn_reduction_pct": churn_reduction,
        "verdict": verdict,
        "highest_leverage_next_fix": highest_leverage,
        "open_defects": open_defects_payload,
        "strategic_advice": advice,
    }

"""TryLo User Journey Funnel & Drop-Off Analysis Service.

Synthesizes open bug reports and tester activity across testing campaigns
into a sequential 5-stage journey funnel:
Discovery -> Auth -> Onboarding -> Core Workflow -> Monetization & Checkout.
"""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
import uuid

from app.models.feedback import FeedbackSubmission


STAGE_DEFINITIONS = [
    {
        "id": "discovery",
        "name": "Discovery & Landing",
        "order": 1,
        "keywords": ["landing", "home", "responsive", "hero", "seo", "link", "banner", "footer", "mobile view"],
        "recommendation": "Maintain high contrast on primary CTAs and verify responsive layout below 400px width.",
    },
    {
        "id": "auth",
        "name": "Authentication & Sign-Up",
        "order": 2,
        "keywords": ["login", "signup", "register", "password", "token", "otp", "magic link", "email verification", "cookie", "session"],
        "recommendation": "Ensure silent session refresh and clear validation errors on login and sign-up forms.",
    },
    {
        "id": "onboarding",
        "name": "Onboarding & Setup",
        "order": 3,
        "keywords": ["onboarding", "wizard", "setup", "profile", "permission", "welcome", "empty state", "confusing", "guide"],
        "recommendation": "Add step-by-step progress cues and clear sample data so first-time users reach value fast.",
    },
    {
        "id": "core_workflow",
        "name": "Core Feature Workflow",
        "order": 4,
        "keywords": ["feature", "dashboard", "action", "create", "export", "submit", "freeze", "crash", "bug", "hang", "unresponsive", "click"],
        "recommendation": "Guard async submissions against duplicate clicks and isolate view crashes with error boundaries.",
    },
    {
        "id": "checkout",
        "name": "Monetization & Checkout",
        "order": 5,
        "keywords": ["checkout", "payment", "stripe", "card", "billing", "invoice", "price", "pricing", "plan", "upgrade", "subscription", "promo", "coupon"],
        "recommendation": "Validate payment confirmation retries, coupon totals, and explicit timeout states at checkout.",
    },
]


def reconstruct_user_journey_funnel(
    submissions: List[FeedbackSubmission],
    campaign_title: Optional[str] = None,
    campaign_id: Optional[uuid.UUID] = None,
    total_testers: Optional[int] = None,
) -> Dict[str, Any]:
    """Reconstruct tester drop-off funnel strictly from campaign feedback & tester counts."""
    camp_name = campaign_title or "All Campaigns"
    open_submissions = [
        s for s in submissions if (s.status or "").lower().strip() != "resolved"
    ]

    stage_defects: Dict[str, List[FeedbackSubmission]] = {s["id"]: [] for s in STAGE_DEFINITIONS}

    for sub in open_submissions:
        corpus = f"{sub.title or ''} {sub.description or ''} {sub.reproduction_steps or ''}".lower()
        matched = False
        for sdef in STAGE_DEFINITIONS:
            if any(kw in corpus for kw in sdef["keywords"]):
                stage_defects[sdef["id"]].append(sub)
                matched = True
                break

        if not matched:
            stage_defects["core_workflow"].append(sub)

    distinct_submitters = {
        sub.tester_id for sub in submissions if getattr(sub, "tester_id", None) is not None
    }
    evaluated_testers = (
        int(total_testers)
        if total_testers is not None and total_testers > 0
        else len(distinct_submitters)
    )
    current_retained_testers = evaluated_testers

    stages_result: List[Dict[str, Any]] = []
    critical_drop_stage = "None (Balanced Flow)"
    worst_drop = 0
    worst_defect_count = 0

    for sdef in STAGE_DEFINITIONS:
        defects = stage_defects[sdef["id"]]
        defect_count = len(defects)
        critical_count = sum(1 for d in defects if d.severity == "critical")
        high_count = sum(1 for d in defects if d.severity == "high")

        # Start every stage at 100% pass rate and penalize strictly for unresolved reports
        penalty = (critical_count * 22) + (high_count * 12) + (defect_count * 4)
        pass_rate = max(18, min(100, 100 - penalty))
        drop_off = 100 - pass_rate

        if drop_off > worst_drop or (
            drop_off == worst_drop and defect_count > worst_defect_count and drop_off > 0
        ):
            worst_drop = drop_off
            worst_defect_count = defect_count
            critical_drop_stage = sdef["name"]

        if pass_rate >= 88 and critical_count == 0:
            status = "healthy"
        elif pass_rate >= 70 and critical_count == 0:
            status = "warning"
        else:
            status = "critical_bottleneck"

        top_defect_headline = None
        if defects:
            sorted_defects = sorted(
                defects,
                key=lambda d: 3 if d.severity == "critical" else (2 if d.severity == "high" else 1),
                reverse=True,
            )
            top_defect_headline = sorted_defects[0].title

        stages_result.append({
            "stage_id": sdef["id"],
            "stage_name": sdef["name"],
            "order": sdef["order"],
            "testers_reached": current_retained_testers,
            "pass_rate_percentage": pass_rate,
            "drop_off_percentage": drop_off,
            "status": status,
            "reported_defects_count": defect_count,
            "top_defect_headline": top_defect_headline,
            "ai_recommendation": sdef["recommendation"],
        })

        if current_retained_testers > 0:
            current_retained_testers = max(
                0, int(round(current_retained_testers * (pass_rate / 100.0)))
            )

    avg_pass = int(round(sum(s["pass_rate_percentage"] for s in stages_result) / len(stages_result)))

    if worst_drop == 0:
        executive_takeaway = (
            "All 5 journey stages are clear with zero unresolved blockers across evaluated feedback."
        )
    elif worst_drop > 25:
        executive_takeaway = (
            f"Primary funnel bottleneck detected at '{critical_drop_stage}' ({worst_drop}% friction from "
            f"{worst_defect_count} unresolved report(s)). Fix issues in this stage first to lift completion."
        )
    else:
        executive_takeaway = (
            f"Highest friction currently appears at '{critical_drop_stage}' ({worst_drop}% drop-off across "
            f"{worst_defect_count} unresolved report(s)); remaining stages stay healthy."
        )

    return {
        "campaign_id": campaign_id,
        "campaign_title": camp_name,
        "overall_funnel_efficiency_score": avg_pass,
        "critical_drop_off_stage": critical_drop_stage,
        "total_testers_evaluated": evaluated_testers,
        "stages": stages_result,
        "executive_funnel_takeaway": executive_takeaway,
        "reconstructed_at": datetime.now(timezone.utc),
    }

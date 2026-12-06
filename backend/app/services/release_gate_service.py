"""TryLo Release Gate & Embeddable Widget Token Service.

Provides:
1. Deterministic HMAC-SHA256 scoped tokens for CI/CD Release Gates and Embeddable Beta Widgets.
2. Real-time campaign Release Gate evaluation (Pass / Warn / Blocked) across bug reports and retests.
3. GitHub Actions workflow template and SVG status badge generation.
"""

import hashlib
import hmac
from typing import Any, Dict, List
import uuid

from app.core.config import settings
from app.models.campaign import Campaign
from app.models.feedback import (
    FEEDBACK_STATUS_IN_REVIEW,
    FEEDBACK_STATUS_NEEDS_RETEST,
    FEEDBACK_STATUS_RESOLVED,
    FEEDBACK_STATUS_SUBMITTED,
    FEEDBACK_TYPE_BUG,
    SEVERITY_CRITICAL,
    SEVERITY_HIGH,
    SEVERITY_LOW,
    SEVERITY_MEDIUM,
    FeedbackSubmission,
)
from app.models.shadow_twin import ShadowTwinGraph
from app.models.task_progress import CampaignTaskProgress, TASK_PROGRESS_COMPLETED

OPEN_BUG_STATUSES = {
    FEEDBACK_STATUS_SUBMITTED,
    FEEDBACK_STATUS_IN_REVIEW,
    FEEDBACK_STATUS_NEEDS_RETEST,
}


def generate_scoped_token(purpose: str, campaign_id: uuid.UUID) -> str:
    """Create a deterministic, verifiable HMAC token scoped to purpose + campaign_id."""
    secret = settings.JWT_SECRET_KEY.encode("utf-8")
    msg = f"trylo:{purpose}:{campaign_id}".encode("utf-8")
    return hmac.new(secret, msg, hashlib.sha256).hexdigest()[:32]


def verify_scoped_token(purpose: str, campaign_id: uuid.UUID, token: str) -> bool:
    """Verify a scoped token in constant time."""
    if not token:
        return False
    expected = generate_scoped_token(purpose, campaign_id)
    return hmac.compare_digest(expected, token.strip())


def build_github_action_yaml(campaign_id: str, api_base_url: str = "http://127.0.0.1:8000") -> str:
    """Generate a copy-paste GitHub Actions workflow snippet for TryLo Release Gate."""
    clean_base = api_base_url.rstrip("/")
    return f"""name: TryLo Pre-Flight Release Gate

on:
  pull_request:
    branches: [main]

jobs:
  trylo-release-gate:
    runs-on: ubuntu-latest
    steps:
      - name: Check TryLo Beta Release Gate
        env:
          TRYLO_GATE_TOKEN: ${{{{ secrets.TRYLO_GATE_TOKEN }}}}
        run: |
          STATUS_JSON=$(curl -fsSL "{clean_base}/api/release-gate/{campaign_id}/status?token=$TRYLO_GATE_TOKEN")
          echo "$STATUS_JSON"
          GATE_STATUS=$(echo "$STATUS_JSON" | python3 -c "import sys,json; print(json.load(sys.stdin)['gate_status'])")
          if [ "$GATE_STATUS" = "blocked" ]; then
            echo "::error::TryLo Release Gate BLOCKED — critical or high-severity beta issues remain open."
            exit 1
          fi
"""


def render_gate_badge_svg(gate_status: str, readiness_score: int) -> str:
    """Render a clean SVG status badge using TryLo palette."""
    normalized = (gate_status or "blocked").lower()
    if normalized == "pass":
        status_label = f"PASS {readiness_score}%"
        right_bg = "#0E7C57"
    elif normalized == "warn":
        status_label = f"WARN {readiness_score}%"
        right_bg = "#9A4200"
    else:
        status_label = f"BLOCKED {readiness_score}%"
        right_bg = "#B91C1C"

    left_text = "TryLo Gate"
    left_width = 76
    right_width = max(86, len(status_label) * 7 + 16)
    total_width = left_width + right_width
    right_center = left_width + right_width / 2

    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="{total_width}" height="22" role="img" aria-label="{left_text}: {status_label}">
  <rect width="{left_width}" height="22" rx="4" fill="#102A35"/>
  <rect x="{left_width}" width="{right_width}" height="22" rx="4" fill="{right_bg}"/>
  <rect x="{left_width}" width="4" height="22" fill="{right_bg}"/>
  <g fill="#FFFFFF" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11" font-weight="bold">
    <text x="{left_width / 2}" y="15">{left_text}</text>
    <text x="{right_center}" y="15">{status_label}</text>
  </g>
</svg>"""


def evaluate_campaign_release_gate(
    campaign: Campaign,
    feedbacks: List[FeedbackSubmission],
    progress_records: List[CampaignTaskProgress],
    shadow_graph: ShadowTwinGraph | None = None,
    api_base_url: str = "http://127.0.0.1:8000",
) -> Dict[str, Any]:
    """Evaluate launch readiness and build structured PR gate checks for a campaign."""
    bugs = [f for f in feedbacks if f.feedback_type == FEEDBACK_TYPE_BUG]
    open_bugs = [f for f in bugs if f.status in OPEN_BUG_STATUSES]
    resolved_bugs = [f for f in bugs if f.status == FEEDBACK_STATUS_RESOLVED]

    open_critical = [f for f in open_bugs if f.severity == SEVERITY_CRITICAL]
    open_high = [f for f in open_bugs if f.severity == SEVERITY_HIGH]
    open_medium_low = [
        f for f in open_bugs if f.severity in (SEVERITY_MEDIUM, SEVERITY_LOW, None)
    ]
    needs_retest = [f for f in bugs if f.status == FEEDBACK_STATUS_NEEDS_RETEST]

    total_tasks = len(campaign.testing_tasks or [])
    completed_task_ids = {
        p.task_id
        for p in progress_records
        if p.status == TASK_PROGRESS_COMPLETED and p.task_id
    }
    task_coverage_pct = (
        round((len(completed_task_ids) / total_tasks) * 100.0, 1)
        if total_tasks > 0
        else 100.0
    )

    shadow_coverage_pct = None
    if shadow_graph and shadow_graph.coverage_metrics:
        shadow_coverage_pct = float(
            shadow_graph.coverage_metrics.get("overall_coverage_pct", 0.0)
        )

    # Gate decision
    if len(open_critical) > 0 or len(open_high) > 0:
        gate_status = "blocked"
        verdict_summary = (
            f"Blocked: {len(open_critical)} critical and {len(open_high)} high-severity bug(s) remain open."
        )
    elif len(needs_retest) > 0 or len(open_medium_low) > 0:
        gate_status = "warn"
        verdict_summary = (
            f"Warning: {len(needs_retest)} retest(s) pending and {len(open_medium_low)} medium/low bug(s) open."
        )
    else:
        gate_status = "pass"
        verdict_summary = "Ready to merge: all critical, high, and retest checks passed."

    # Score calculation (100 baseline minus weighted penalties)
    score = 100
    score -= len(open_critical) * 35
    score -= len(open_high) * 20
    score -= len(needs_retest) * 10
    score -= len(open_medium_low) * 5
    if total_tasks > 0 and task_coverage_pct < 50.0:
        score -= 10
    readiness_score = max(0, min(100, int(round(score))))

    checks = [
        {
            "key": "critical_defects",
            "label": "Zero Critical Bugs Open",
            "status": "fail" if open_critical else "pass",
            "detail": (
                f"{len(open_critical)} critical bug(s) blocking release."
                if open_critical
                else "0 critical defects open."
            ),
        },
        {
            "key": "high_defects",
            "label": "Zero High-Severity Bugs Open",
            "status": "fail" if open_high else "pass",
            "detail": (
                f"{len(open_high)} high-severity bug(s) require resolution."
                if open_high
                else "0 high-severity defects open."
            ),
        },
        {
            "key": "retest_closure",
            "label": "Retest Verification Closed",
            "status": "warn" if needs_retest else "pass",
            "detail": (
                f"{len(needs_retest)} fix(es) awaiting retest confirmation."
                if needs_retest
                else f"All resolved defects verified ({len(resolved_bugs)} resolved)."
            ),
        },
        {
            "key": "task_coverage",
            "label": "Campaign Task Coverage",
            "status": "pass" if task_coverage_pct >= 50.0 else "warn",
            "detail": (
                f"{len(completed_task_ids)}/{total_tasks} tasks completed ({task_coverage_pct:.0f}%)."
                if total_tasks > 0
                else "No structured tasks configured."
            ),
        },
    ]

    blockers = [
        {
            "feedback_id": str(b.id),
            "title": b.title,
            "severity": b.severity or "medium",
            "status": b.status,
            "created_at": b.created_at,
        }
        for b in (open_critical + open_high + needs_retest)[:10]
    ]

    gate_token = generate_scoped_token("release-gate", campaign.id)
    clean_base = api_base_url.rstrip("/")

    return {
        "campaign_id": campaign.id,
        "campaign_title": campaign.title,
        "gate_status": gate_status,
        "passed": gate_status != "blocked",
        "readiness_score": readiness_score,
        "verdict_summary": verdict_summary,
        "counts": {
            "total_bugs": len(bugs),
            "open_critical": len(open_critical),
            "open_high": len(open_high),
            "open_medium_low": len(open_medium_low),
            "needs_retest": len(needs_retest),
            "resolved_bugs": len(resolved_bugs),
            "task_coverage_pct": task_coverage_pct,
            "shadow_coverage_pct": shadow_coverage_pct,
        },
        "checks": checks,
        "blockers": blockers,
        "gate_token": gate_token,
        "status_endpoint_url": f"{clean_base}/api/release-gate/{campaign.id}/status?token={gate_token}",
        "badge_svg_url": f"{clean_base}/api/release-gate/{campaign.id}/badge.svg?token={gate_token}",
        "github_action_yaml": build_github_action_yaml(str(campaign.id), clean_base),
    }

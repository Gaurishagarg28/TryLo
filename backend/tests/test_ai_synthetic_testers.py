"""Tests for TryLo Pre-Flight Persona Audit Service."""

import uuid
from app.models.campaign import Campaign
from app.services.ai_synthetic_testers import run_synthetic_persona_audit


def test_run_synthetic_persona_audit_heuristic(monkeypatch):
    from app.services import ai_synthetic_testers

    monkeypatch.setattr(ai_synthetic_testers, "is_gemini_configured", lambda: False)

    camp = Campaign()
    camp.id = uuid.uuid4()
    camp.title = "FinTech SaaS Webhook Gateway"
    camp.description = "Test our payment processing webhooks and checkout API integration."
    camp.product_url = "https://sandbox.fintech.dev"
    camp.access_instructions = "Use test account demo@fintech.dev"
    camp.testing_tasks = [
        {"id": str(uuid.uuid4()), "title": "Connect Stripe Webhook", "order": 1},
        {"id": str(uuid.uuid4()), "title": "Simulate Checkout Charge", "order": 2},
        {"id": str(uuid.uuid4()), "title": "Verify Refund Idempotency", "order": 3},
    ]
    camp.target_audience = {"skills": ["QA Testing"], "devices": ["Web Browser"]}

    audit = run_synthetic_persona_audit(camp)
    assert audit["campaign_id"] == camp.id
    assert audit["campaign_title"] == "FinTech SaaS Webhook Gateway"
    assert 35 <= audit["readiness_score"] <= 98
    assert len(audit["personas"]) == 3
    assert "AI" not in audit["engine_used"]

    persona_roles = [p["persona_role"] for p in audit["personas"]]
    assert any("First-Time" in r for r in persona_roles)
    assert any("Power User" in r for r in persona_roles)
    assert any("Accessibility" in r for r in persona_roles)

    for p in audit["personas"]:
        assert len(p["key_observations"]) > 0
        assert p["simulated_bug_report"] is not None
        assert p["simulated_bug_report"]["severity"] in ["low", "medium", "high", "critical"]
        assert len(p["actionable_recommendations"]) > 0


def test_run_synthetic_persona_audit_structured_json_mock(monkeypatch):
    from app.services import ai_synthetic_testers

    monkeypatch.setattr(ai_synthetic_testers, "is_gemini_configured", lambda: True)
    mock_json_response = {
        "readiness_score": 86,
        "executive_summary": "Pre-flight audit shows clear onboarding steps; double-submit locking on checkout needs tightening.",
        "personas": [
            {
                "persona_id": "persona_novice",
                "overall_score": 88,
                "verdict": "CLEAR TO PROCEED",
                "key_observations": ["Clean doctor directory filters.", "Booking CTA is visible above fold."],
                "simulated_bug_report": {
                    "title": "Timezone badge uses UTC abbreviation instead of local time",
                    "severity": "low",
                    "steps": "1. Open booking slot picker\n2. Check evening times",
                    "expected": "Slot displays user timezone cleanly.",
                    "actual": "Slot shows raw UTC offset.",
                },
                "actionable_recommendations": ["Render browser-detected timezone label."],
            },
            {
                "persona_id": "persona_power",
                "overall_score": 82,
                "verdict": "ROBUST CORE FLOW",
                "key_observations": ["Validated instant slot conflict check."],
                "simulated_bug_report": {
                    "title": "Booking form allows double-click submit before lock",
                    "severity": "medium",
                    "steps": "1. Double-click Confirm Visit",
                    "expected": "Button disables immediately.",
                    "actual": "Second request fires and returns 409.",
                },
                "actionable_recommendations": ["Disable Confirm Visit during pending request."],
            },
            {
                "persona_id": "persona_a11y",
                "overall_score": 88,
                "verdict": "ACCESSIBILITY COMPLIANT",
                "key_observations": ["Tested 375px layout and focus outline order."],
                "simulated_bug_report": {
                    "title": "Calendar popover overflows left margin on 375px screens",
                    "severity": "low",
                    "steps": "1. Open date picker at 375px width",
                    "expected": "Popover fits inside viewport.",
                    "actual": "Left edge clips by 8px.",
                },
                "actionable_recommendations": ["Constrain date popover width with max-w-[calc(100vw-2rem)]."],
            },
        ],
    }
    monkeypatch.setattr(ai_synthetic_testers, "generate_json_with_gemini", lambda *args, **kwargs: mock_json_response)

    camp = Campaign()
    camp.id = uuid.uuid4()
    camp.title = "HealthTrack Telehealth"
    camp.description = "Video consultations between patients and doctors."
    camp.testing_tasks = [{"id": "t1", "title": "Book Consultation Slot"}]

    audit = run_synthetic_persona_audit(camp)
    assert audit["engine_used"] == "Pre-Flight Readiness Engine"
    assert audit["readiness_score"] == 86
    assert "EXECUTIVE_SUMMARY:" not in audit["executive_summary"]
    assert len(audit["personas"]) == 3
    assert audit["personas"][0]["overall_score"] == 88
    assert audit["personas"][0]["simulated_bug_report"]["title"] == "Timezone badge uses UTC abbreviation instead of local time"


def test_run_synthetic_persona_audit_text_fallback_parses_cleanly(monkeypatch):
    from app.services import ai_synthetic_testers

    monkeypatch.setattr(ai_synthetic_testers, "is_gemini_configured", lambda: True)
    monkeypatch.setattr(ai_synthetic_testers, "generate_json_with_gemini", lambda *args, **kwargs: None)
    mock_llm_response = (
        "EXECUTIVE_SUMMARY: Pre-flight audit indicates strong onboarding clarity with minor touch-target fixes needed.\n"
        "SCORE: 84\n"
        "PERSONA_JORDAN: 86/100 | Clean onboarding | BUG: Minor padding shift on iPad (low)"
    )
    monkeypatch.setattr(ai_synthetic_testers, "generate_text_with_gemini", lambda *args, **kwargs: mock_llm_response)

    camp = Campaign()
    camp.id = uuid.uuid4()
    camp.title = "HealthTrack Telehealth"
    camp.description = "Video consultations between patients and doctors."
    camp.testing_tasks = []

    audit = run_synthetic_persona_audit(camp)
    assert audit["readiness_score"] == 84
    assert audit["executive_summary"] == "Pre-flight audit indicates strong onboarding clarity with minor touch-target fixes needed."
    assert "PERSONA_JORDAN" not in audit["executive_summary"]

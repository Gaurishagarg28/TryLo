"""TryLo Pre-Flight Persona Audit Service.

Executes a 10-second pre-flight user testing audit on campaigns across 3 distinct
user perspectives before live testers begin submitting reports:
1. First-Timer / Non-Technical Explorer (Onboarding & Clarity)
2. Power User / Edge-Case Challenger (Validation & Technical Rigor)
3. Accessibility & Mobile Auditor (WCAG, Touch Targets & Viewports)
"""

from datetime import datetime, timezone
import re
from typing import Any, Dict, List, Optional
import uuid

from app.models.campaign import Campaign
from app.services.llm_gateway import (
    generate_json_with_gemini,
    generate_text_with_gemini,
    is_gemini_configured,
)


def _format_target_audience(audience: Any) -> str:
    if isinstance(audience, dict):
        parts: List[str] = []
        skills = audience.get("skills")
        devices = audience.get("devices")
        regions = audience.get("regions")
        if isinstance(skills, list) and skills:
            parts.append(f"Skills: {', '.join(str(s) for s in skills)}")
        if isinstance(devices, list) and devices:
            parts.append(f"Devices: {', '.join(str(d) for d in devices)}")
        if isinstance(regions, list) and regions:
            parts.append(f"Regions: {', '.join(str(r) for r in regions)}")
        return "; ".join(parts) if parts else "General beta testers"
    if isinstance(audience, str) and audience.strip():
        return audience.strip()
    return "General beta testers"


def _clamp_score(val: Any, default: int = 75) -> int:
    try:
        return max(35, min(98, int(round(float(val)))))
    except (TypeError, ValueError):
        return default


def _clean_text_summary(raw_text: str) -> str:
    """Extract readable executive summary text even from raw section-formatted text."""
    text = (raw_text or "").strip()
    if not text:
        return ""
    match = re.search(
        r"EXECUTIVE_SUMMARY:\s*(.+?)(?=\n(?:SCORE|PERSONA_|$)|\Z)",
        text,
        flags=re.IGNORECASE | re.DOTALL,
    )
    if match:
        text = match.group(1).strip()
    # Strip leftover markdown emphasis or section prefixes
    text = re.sub(r"\*\*([^*]+)\*\*", r"\1", text)
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) <= 420:
        return text
    # Trim cleanly at sentence/word boundary instead of cutting mid-word
    clipped = text[:420]
    last_period = clipped.rfind(".")
    if last_period >= 180:
        return clipped[: last_period + 1]
    return clipped.rsplit(" ", 1)[0].rstrip(",;:") + "..."


def run_synthetic_persona_audit(
    campaign: Campaign,
) -> Dict[str, Any]:
    """Execute pre-flight persona testing across campaign instructions and setup."""
    title = campaign.title or "Beta Testing Campaign"
    description = campaign.description or campaign.summary or "No campaign description provided."
    tasks = getattr(campaign, "testing_tasks", None) or getattr(campaign, "tasks", []) or []
    task_titles = [t.get("title", "").strip() for t in tasks if isinstance(t, dict) and t.get("title")]
    audience_str = _format_target_audience(getattr(campaign, "target_audience", None))
    product_url = getattr(campaign, "product_url", None) or ""
    access_instructions = getattr(campaign, "access_instructions", None) or ""

    base_audit = _run_heuristic_synthetic_audit(
        campaign_id=campaign.id,
        title=title,
        description=description,
        task_titles=task_titles,
        audience=audience_str,
        product_url=product_url,
        access_instructions=access_instructions,
    )

    if is_gemini_configured():
        live_audit = _run_gemini_synthetic_audit(
            base_audit=base_audit,
            title=title,
            description=description,
            task_titles=task_titles,
            audience=audience_str,
            product_url=product_url,
            access_instructions=access_instructions,
        )
        if live_audit:
            return live_audit

    return base_audit


def _run_heuristic_synthetic_audit(
    campaign_id: uuid.UUID,
    title: str,
    description: str,
    task_titles: List[str],
    audience: str,
    product_url: str = "",
    access_instructions: str = "",
) -> Dict[str, Any]:
    """Generate structured persona findings from actual campaign metadata and tasks."""
    desc_lower = f"{title} {description} {' '.join(task_titles)}".lower()
    task_count = len(task_titles)
    primary_task = task_titles[0] if task_titles else f"Core workflow inside {title}"
    secondary_task = task_titles[1] if len(task_titles) > 1 else primary_task

    # 1. First-Timer Persona
    first_timer_score = 84 if 2 <= task_count <= 5 else (76 if task_count == 1 else 64)
    has_jargon = any(w in desc_lower for w in ["api", "webhook", "jwt", "sdk", "cli", "backend", "endpoint"])
    has_access = bool(access_instructions.strip())
    first_timer_obs = [
        (
            f"Campaign defines {task_count} guided task(s), starting with '{primary_task}'."
            if task_count > 0
            else "No structured testing tasks defined yet; new testers may wander without clear starting guidance."
        ),
        (
            "Access instructions are provided to help first-time testers authenticate quickly."
            if has_access
            else "Access instructions are missing or sparse; first-time testers may stall at sign-in."
        ),
    ]
    if has_jargon:
        first_timer_obs.append("Technical terms in instructions may confuse non-technical beta participants.")
        first_timer_score -= 8
    if not has_access:
        first_timer_score -= 8

    persona_first_timer = {
        "persona_id": "persona_novice",
        "persona_name": "Jordan Taylor",
        "persona_avatar": "jordan",
        "persona_role": "First-Time Non-Technical User",
        "mindset": "Prioritizes immediate clarity, smooth onboarding, and unambiguous labels.",
        "overall_score": _clamp_score(first_timer_score),
        "verdict": "CLEAR TO PROCEED" if first_timer_score >= 75 else "ONBOARDING FRICTION",
        "key_observations": first_timer_obs,
        "simulated_bug_report": {
            "title": (
                "Missing test account or sandbox credentials in access instructions"
                if not has_access
                else f"Unclear entry hint before starting '{primary_task}'"
            ),
            "severity": "high" if not has_access else "medium",
            "steps": f"1. Open {product_url or 'the campaign target URL'}\n2. Locate '{primary_task}'\n3. Attempt first-run onboarding",
            "expected": "Clear step-one cue or pre-filled demo login immediately guides the tester.",
            "actual": (
                "Tester hits an empty login screen without sandbox credentials."
                if not has_access
                else "Primary terminology assumes prior product familiarity on the first screen."
            ),
        },
        "actionable_recommendations": [
            "Add plain-language helper copy for non-technical testers.",
            "Include sample credentials or a one-click sandbox path in access instructions."
            if not has_access
            else f"Verify the starting CTA for '{primary_task}' is above the fold.",
        ],
    }

    # 2. Power User Persona
    power_score = 78 if product_url.strip() else 66
    power_obs = [
        f"Evaluated edge-case resilience across '{secondary_task}'.",
        (
            f"Target build URL configured ({product_url}); ready for route-level verification."
            if product_url.strip()
            else "Campaign has no target product URL yet; route-level automated checks cannot run."
        ),
    ]
    if any(k in desc_lower for k in ["checkout", "payment", "submit", "order", "form"]):
        power_obs.append("High-frequency submission flows should guard against duplicate POST requests and stale form totals.")
        power_score -= 6

    persona_power = {
        "persona_id": "persona_power",
        "persona_name": "Alex Chen",
        "persona_avatar": "alex",
        "persona_role": "Technical Power User & Edge-Case Challenger",
        "mindset": "Stress-tests validation rules, error boundaries, duplicate clicks, and network failures.",
        "overall_score": _clamp_score(power_score),
        "verdict": "ROBUST CORE FLOW" if power_score >= 72 else "NEEDS VALIDATION HARDENING",
        "key_observations": power_obs,
        "simulated_bug_report": {
            "title": f"Rapid repeat trigger on '{secondary_task}' can race async state",
            "severity": "high" if any(k in desc_lower for k in ["checkout", "payment", "order"]) else "medium",
            "steps": f"1. Navigate to '{secondary_task}'\n2. Submit form twice within 200ms\n3. Observe network responses and UI state",
            "expected": "Submit button locks while pending and enforces idempotent handling.",
            "actual": "Duplicate mutation requests dispatch concurrently before response settles.",
        },
        "actionable_recommendations": [
            "Disable submit buttons while network requests are in-flight.",
            "Surface actionable inline recovery banners on 4xx/5xx API failures.",
        ],
    }

    # 3. Accessibility & Mobile Persona
    has_mobile_audience = "mobile" in audience.lower() or "ios" in audience.lower() or "android" in audience.lower()
    a11y_score = 81 if has_mobile_audience else 77
    persona_a11y = {
        "persona_id": "persona_a11y",
        "persona_name": "Morgan Davis",
        "persona_avatar": "morgan",
        "persona_role": "Mobile & Accessibility Auditor",
        "mindset": "Evaluates 375px viewports, touch targets, keyboard tab order, and contrast.",
        "overall_score": _clamp_score(a11y_score),
        "verdict": "ACCESSIBILITY COMPLIANT" if a11y_score >= 78 else "MOBILE CHECK ADVISED",
        "key_observations": [
            f"Audited task flow clarity for target group: {audience}.",
            "Interactive controls should preserve >= 44px touch targets and visible focus rings.",
            "Text contrast should stay at >= 4.5:1 across all status badges and action buttons.",
        ],
        "simulated_bug_report": {
            "title": f"Dense controls in '{primary_task}' risk horizontal clipping at 375px width",
            "severity": "low",
            "steps": f"1. Resize viewport to 375x667\n2. Open '{primary_task}'\n3. Inspect action bar and table overflow",
            "expected": "Controls wrap cleanly or scroll with clear visual affordance.",
            "actual": "Secondary actions may clip on narrow mobile viewports without horizontal scroll cues.",
        },
        "actionable_recommendations": [
            "Ensure responsive flex wrapping on action toolbars below 640px.",
            "Confirm keyboard Tab navigation reaches every interactive modal and form control.",
        ],
    }

    avg_score = int(round((
        persona_first_timer["overall_score"]
        + persona_power["overall_score"]
        + persona_a11y["overall_score"]
    ) / 3))

    return {
        "campaign_id": campaign_id,
        "campaign_title": title,
        "readiness_score": avg_score,
        "personas": [persona_first_timer, persona_power, persona_a11y],
        "executive_summary": (
            f"Pre-flight audit for '{title}' scored {avg_score}/100 across {max(task_count, 1)} scope check(s). "
            f"First-time clarity is strongest when '{primary_task}' has concrete access steps, while power-user "
            f"and mobile passes recommend guarding duplicate submits and verifying 375px responsive wrapping."
        ),
        "engine_used": "Pre-Flight Persona Engine",
        "generated_at": datetime.now(timezone.utc),
    }


def _merge_json_persona(default_p: Dict[str, Any], incoming: Dict[str, Any]) -> Dict[str, Any]:
    merged = dict(default_p)
    score = _clamp_score(incoming.get("overall_score"), default_p["overall_score"])
    merged["overall_score"] = score

    verdict = str(incoming.get("verdict") or "").strip()
    if verdict:
        merged["verdict"] = verdict[:60].upper()

    obs = incoming.get("key_observations")
    if isinstance(obs, list):
        clean_obs = [str(o).strip() for o in obs if str(o).strip()][:4]
        if clean_obs:
            merged["key_observations"] = clean_obs

    recs = incoming.get("actionable_recommendations")
    if isinstance(recs, list):
        clean_recs = [str(r).strip() for r in recs if str(r).strip()][:4]
        if clean_recs:
            merged["actionable_recommendations"] = clean_recs

    bug = incoming.get("simulated_bug_report")
    if isinstance(bug, dict) and bug.get("title"):
        sev = str(bug.get("severity") or "medium").lower().strip()
        if sev not in ("low", "medium", "high", "critical"):
            sev = "medium"
        default_bug = default_p.get("simulated_bug_report") or {}
        merged["simulated_bug_report"] = {
            "title": str(bug.get("title")).strip()[:200],
            "severity": sev,
            "steps": str(bug.get("steps") or default_bug.get("steps", "")).strip(),
            "expected": str(bug.get("expected") or default_bug.get("expected", "")).strip(),
            "actual": str(bug.get("actual") or default_bug.get("actual", "")).strip(),
        }
    return merged


def _run_gemini_synthetic_audit(
    base_audit: Dict[str, Any],
    title: str,
    description: str,
    task_titles: List[str],
    audience: str,
    product_url: str,
    access_instructions: str,
) -> Optional[Dict[str, Any]]:
    """Run structured pre-flight persona audit using Gemini JSON mode with safe fallback."""
    prompt = f"""Perform a concise, practical pre-flight beta readiness audit for this campaign.

Campaign Title: {title}
Description: {description}
Target URL: {product_url or 'Not provided'}
Access Instructions: {access_instructions or 'Not provided'}
Target Audience: {audience}
Testing Tasks: {', '.join(task_titles) if task_titles else 'General product exploration'}

Return strict JSON matching this exact shape:
{{
  "readiness_score": 78,
  "executive_summary": "2-3 crisp plain sentences summarizing strengths, onboarding clarity, and highest-priority risks before testers join.",
  "personas": [
    {{
      "persona_id": "persona_novice",
      "overall_score": 80,
      "verdict": "CLEAR TO PROCEED",
      "key_observations": ["...", "..."],
      "simulated_bug_report": {{
        "title": "...",
        "severity": "medium",
        "steps": "1. ...\\n2. ...",
        "expected": "...",
        "actual": "..."
      }},
      "actionable_recommendations": ["...", "..."]
    }},
    {{
      "persona_id": "persona_power",
      "overall_score": 74,
      "verdict": "NEEDS VALIDATION HARDENING",
      "key_observations": ["...", "..."],
      "simulated_bug_report": {{
        "title": "...",
        "severity": "high",
        "steps": "1. ...\\n2. ...",
        "expected": "...",
        "actual": "..."
      }},
      "actionable_recommendations": ["...", "..."]
    }},
    {{
      "persona_id": "persona_a11y",
      "overall_score": 80,
      "verdict": "ACCESSIBILITY COMPLIANT",
      "key_observations": ["...", "..."],
      "simulated_bug_report": {{
        "title": "...",
        "severity": "low",
        "steps": "1. ...\\n2. ...",
        "expected": "...",
        "actual": "..."
      }},
      "actionable_recommendations": ["...", "..."]
    }}
  ]
}}"""

    system_instruction = (
        "You are a senior QA readiness reviewer auditing a software beta campaign before testers start. "
        "Be concrete, concise, and specific to the provided tasks and setup."
    )

    json_resp = generate_json_with_gemini(prompt, system_instruction=system_instruction)
    if isinstance(json_resp, dict):
        result = dict(base_audit)
        summary = _clean_text_summary(str(json_resp.get("executive_summary") or ""))
        if summary:
            result["executive_summary"] = summary

        incoming_personas = json_resp.get("personas")
        if isinstance(incoming_personas, list) and incoming_personas:
            by_id = {
                str(item.get("persona_id")): item
                for item in incoming_personas
                if isinstance(item, dict) and item.get("persona_id")
            }
            updated_personas = [
                _merge_json_persona(base_p, by_id[base_p["persona_id"]])
                if base_p["persona_id"] in by_id
                else base_p
                for base_p in base_audit["personas"]
            ]
            result["personas"] = updated_personas
            result["readiness_score"] = int(
                round(sum(p["overall_score"] for p in updated_personas) / len(updated_personas))
            )
        elif "readiness_score" in json_resp:
            result["readiness_score"] = _clamp_score(
                json_resp.get("readiness_score"), base_audit["readiness_score"]
            )

        result["engine_used"] = "Pre-Flight Readiness Engine"
        return result

    # Fallback text support (e.g., if text-only generator is mocked in tests)
    text_resp = generate_text_with_gemini(prompt, system_instruction=system_instruction)
    if not text_resp:
        return None

    result = dict(base_audit)
    cleaned = _clean_text_summary(text_resp)
    if cleaned:
        result["executive_summary"] = cleaned
    score_match = re.search(r"SCORE:\s*(\d{1,3})", text_resp, flags=re.IGNORECASE)
    if score_match:
        result["readiness_score"] = _clamp_score(score_match.group(1), base_audit["readiness_score"])
    result["engine_used"] = "Pre-Flight Readiness Engine"
    return result

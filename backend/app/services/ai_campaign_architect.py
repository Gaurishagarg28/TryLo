"""TryLo AI Campaign Architect & Onboarding Service.

Generates and normalizes complete, production-ready beta testing campaign configurations
from a single natural-language founder prompt (covering campaign goals, required skills,
perks or monetary rewards, target devices, screening questions, and testing tasks).
"""

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple
import json
import re
import uuid

from app.models.campaign import (
    ALLOWED_PRODUCT_TYPES,
    ALLOWED_REWARD_TYPES,
    REWARD_TYPE_MONETARY,
    REWARD_TYPE_PERK,
    REWARD_TYPE_UNPAID,
)
from app.services.llm_gateway import generate_text_with_gemini, is_gemini_configured

CURRENCY_SYMBOL_TO_ISO = {
    "$": "USD",
    "US$": "USD",
    "USD": "USD",
    "₹": "INR",
    "RS": "INR",
    "RS.": "INR",
    "INR": "INR",
    "€": "EUR",
    "EUR": "EUR",
    "£": "GBP",
    "GBP": "GBP",
    "CAD": "CAD",
    "AUD": "AUD",
}

SKILL_PATTERNS: List[Tuple[str, str]] = [
    (r"\breact\s*native\b", "React Native"),
    (r"\breact\b", "React"),
    (r"\bnext\.?js\b", "Next.js"),
    (r"\btypescript\b", "TypeScript"),
    (r"\bjavascript\b", "JavaScript/TypeScript"),
    (r"\bpython\b", "Python"),
    (r"\bnode\.?js\b", "Node.js"),
    (r"\bflutter\b", "Flutter"),
    (r"\bswift\b", "Swift / iOS"),
    (r"\bkotlin\b", "Kotlin / Android"),
    (r"\bsql\b|\bpostgres\b", "SQL / Database"),
    (r"\bfigma\b|\bdesign review\b", "Figma / Design Review"),
    (r"\bui\s*/\s*ux\b|\bux\b|\bui\b|\busability\b", "UI/UX Feedback"),
    (r"\bqa\b|\bquality assurance\b|\bmanual testing\b|\bregression\b", "QA Testing"),
    (r"\bperformance\b|\bload testing\b|\blatency\b|\bstress test\b", "Performance Testing"),
    (r"\bsecurity\b|\bpenetration\b|\bowasp\b|\bvulnerability\b|\bauth audit\b", "Security Audit"),
    (r"\bapi\b|\brest\b|\bgraphql\b|\bwebhook\b|\bpostman\b|\bcurl\b", "API Testing"),
    (r"\baccessibility\b|\ba11y\b|\bwcag\b|\bscreen reader\b", "Accessibility (A11y)"),
    (r"\bmobile\b", "Mobile App Testing"),
    (r"\be-?commerce\b|\bcheckout\b|\bcart\b|\bshopify\b", "E-commerce Testing"),
    (r"\bfintech\b|\bpayment\b|\bupi\b|\bwallet\b|\binvoice\b|\bbank", "Fintech Testing"),
    (r"\bai\b|\bllm\b|\bmachine learning\b|\bchatbot\b|\bprompt\b", "AI / LLM Evaluation"),
    (r"\bautomation\b|\bplaywright\b|\bcypress\b|\bselenium\b", "Test Automation"),
]

INTEREST_PATTERNS: List[Tuple[str, str]] = [
    (r"\bai\b|\bllm\b|\bmachine learning\b|\bgenerative\b", "AI / Machine Learning"),
    (r"\bapi\b|\bsdk\b|\bdeveloper\b|\bcli\b|\bdevops\b|\bcode\b", "Developer Tools"),
    (r"\bfintech\b|\bfinance\b|\bpayment\b|\bwallet\b|\bexpense\b|\bbank\b", "Fintech"),
    (r"\bshop\b|\bstore\b|\be-?commerce\b|\bcheckout\b|\bcart\b|\bretail\b", "E-commerce"),
    (r"\bhealth\b|\bfitness\b|\bmedical\b|\bpatient\b|\bwellness\b|\bworkout\b", "Health & Fitness"),
    (r"\bedtech\b|\blearning\b|\bcourse\b|\bstudent\b|\beducation\b", "EdTech"),
    (r"\bsocial\b|\bcommunity\b|\bchat\b|\bmessaging\b", "Social"),
    (r"\bproductivity\b|\bworkflow\b|\bsaas\b|\bteam\b|\bcollaboration\b", "Productivity"),
]

DEVICE_PATTERNS: List[Tuple[str, str]] = [
    (r"\bios\b|\biphone\b|\bipad\b|\btestflight\b", "iOS"),
    (r"\bandroid\b|\bapk\b|\bplay store\b", "Android"),
    (r"\bmac\b|\bmacos\b", "Mac"),
    (r"\bwindows\b|\bpc\b", "Windows"),
    (r"\blinux\b|\bubuntu\b", "Linux"),
    (r"\bweb\b|\bbrowser\b|\bchrome\b|\bsafari\b|\bfirefox\b|\bdesktop\b|\bsaas\b|\bwebsite\b", "Web Browser"),
]

COUNTRY_PATTERNS: List[Tuple[str, str]] = [
    (r"\bindia\b|\bbengaluru\b|\bbangalore\b|\bmumbai\b|\bdelhi\b|\bhyderabad\b|\bchennai\b|\bpune\b", "India"),
    (r"\bunited states\b|\busa\b|\bu\.s\.\b", "United States"),
    (r"\bunited kingdom\b|\buk\b|\blondon\b", "United Kingdom"),
    (r"\bgermany\b|\bberlin\b", "Germany"),
    (r"\bcanada\b|\btoronto\b", "Canada"),
    (r"\baustralia\b|\bsydney\b", "Australia"),
    (r"\bsingapore\b", "Singapore"),
    (r"\bglobal\b|\bworldwide\b|\banywhere\b|\bremote\b", "Global"),
]


def _normalize_currency(raw: Optional[str]) -> Optional[str]:
    """Normalize currency symbol or name to a valid 3-letter uppercase ISO code."""
    if not raw or not str(raw).strip():
        return None
    cleaned = str(raw).strip().upper()
    if cleaned in CURRENCY_SYMBOL_TO_ISO:
        return CURRENCY_SYMBOL_TO_ISO[cleaned]
    if re.match(r"^[A-Z]{3}$", cleaned):
        return cleaned
    return "USD"


def _extract_url_from_prompt(prompt: str) -> Optional[str]:
    """Extract the first http/https URL found in the prompt."""
    match = re.search(r"https?://[^\s,;\"'<>)\]]+", prompt or "")
    if not match:
        return None
    return match.group(0).rstrip(".")


def _extract_startup_name_from_prompt(prompt: str) -> Optional[str]:
    """Attempt to infer a startup/product name from natural-language phrasing."""
    patterns = [
        r"(?:for|launching|called|named)\s+(?:our\s+(?:app|product|platform|startup|tool)\s+)?[\"']([A-Z][A-Za-z0-9.\-_ ]{1,40})[\"']",
        r"(?:startup|product|app|platform)\s+(?:called|named)\s+([A-Z][A-Za-z0-9.\-_]{1,30})",
    ]
    for pat in patterns:
        match = re.search(pat, prompt or "")
        if match:
            candidate = match.group(1).strip()
            if 2 <= len(candidate) <= 50:
                return candidate
    return None


def _extract_skills(prompt: str) -> List[str]:
    """Extract required or desired tester skills from the prompt."""
    text = prompt or ""
    text_lower = text.lower()
    skills: List[str] = []

    for pattern, label in SKILL_PATTERNS:
        if re.search(pattern, text_lower) and label not in skills:
            skills.append(label)

    # Also parse explicit comma/semicolon lists after "skills:" / "required skills:" / "skills needed:"
    explicit_match = re.search(
        r"(?:required\s+skills|skills\s+needed|skills\s+required|skills)\s*[:\-]\s*([^\n.;]+)",
        text,
        flags=re.IGNORECASE,
    )
    if explicit_match:
        raw_items = re.split(r",|\band\b|/", explicit_match.group(1))
        for item in raw_items:
            cleaned = item.strip(" .:-")
            if 2 <= len(cleaned) <= 45 and cleaned.lower() not in {s.lower() for s in skills}:
                skills.append(cleaned)

    return skills


def _extract_interests(prompt: str) -> List[str]:
    """Extract product interest categories from the prompt."""
    text_lower = (prompt or "").lower()
    interests: List[str] = []
    for pattern, label in INTEREST_PATTERNS:
        if re.search(pattern, text_lower) and label not in interests:
            interests.append(label)
    return interests


def _extract_experience_level(prompt: str) -> str:
    """Extract target tester experience level."""
    text_lower = (prompt or "").lower()
    if any(w in text_lower for w in ["beginner", "novice", "first-time", "first time", "non-technical", "all levels", "anyone"]):
        return "Beginner"
    if any(w in text_lower for w in ["advanced", "senior", "expert", "experienced", "veteran", "pro tester"]):
        return "Advanced"
    return "Intermediate"


def _extract_devices(prompt: str, product_type: str) -> List[str]:
    """Extract target devices/platforms from prompt and product_type."""
    text_lower = (prompt or "").lower()
    devices: List[str] = []
    for pattern, label in DEVICE_PATTERNS:
        if re.search(pattern, text_lower) and label not in devices:
            devices.append(label)

    if not devices:
        if product_type == "iOS App":
            devices = ["iOS"]
        elif product_type == "Android App":
            devices = ["Android"]
        elif product_type == "Desktop App":
            devices = ["Mac", "Windows"]
        elif product_type == "API / Developer Tool":
            devices = ["Linux", "Mac", "Windows"]
        else:
            devices = ["Web Browser"]
    return devices


def _extract_countries(prompt: str) -> List[str]:
    """Extract target geographic countries."""
    text_lower = (prompt or "").lower()
    countries: List[str] = []
    for pattern, label in COUNTRY_PATTERNS:
        if re.search(pattern, text_lower) and label not in countries:
            countries.append(label)
    if not countries:
        return ["India", "Global"]
    return countries


def _extract_max_testers(prompt: str) -> int:
    """Extract tester capacity cap from prompt if specified."""
    text_lower = (prompt or "").lower()
    patterns = [
        r"(?:max|maximum|cap|limit|up to|first|need|looking for|recruiting)\s*(?:of\s*)?(\d{1,4})\s*(?:[a-z\-]+\s+){0,2}(?:testers|users|participants|spots|slots|people)",
        r"(\d{1,4})\s*(?:[a-z\-]+\s+){0,2}(?:testers|users|participants|spots|slots)",
    ]
    for pat in patterns:
        match = re.search(pat, text_lower)
        if match:
            val = int(match.group(1))
            if 1 <= val <= 10000:
                return val
    return 25


def _extract_schedule_dates(prompt: str) -> Tuple[Optional[datetime], Optional[datetime], Optional[datetime]]:
    """Extract optional timeline duration and produce valid future UTC timestamps."""
    text_lower = (prompt or "").lower()
    duration_days: Optional[int] = None

    day_match = re.search(r"(\d{1,3})\s*-?\s*day", text_lower)
    week_match = re.search(r"(\d{1,2})\s*-?\s*week", text_lower)
    month_match = re.search(r"(\d{1,2})\s*-?\s*month", text_lower)

    if day_match:
        duration_days = max(1, min(180, int(day_match.group(1))))
    elif week_match:
        duration_days = max(7, min(180, int(week_match.group(1)) * 7))
    elif month_match:
        duration_days = max(14, min(180, int(month_match.group(1)) * 30))

    if duration_days is None:
        return None, None, None

    now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    app_deadline = now + timedelta(days=3)
    start_date = now + timedelta(days=4)
    end_date = start_date + timedelta(days=duration_days)
    return app_deadline, start_date, end_date


def _extract_reward_config(
    prompt: str,
    reward_preference: Optional[str] = None,
) -> Dict[str, Any]:
    """Extract reward_type, reward_amount, reward_currency, reward_description, and reward_eligibility."""
    text = prompt or ""
    text_lower = text.lower()
    pref = (reward_preference or "auto").strip().lower()

    # Detect explicit unpaid intent
    is_unpaid_text = any(
        w in text_lower
        for w in ["unpaid", "volunteer", "no pay", "no compensation", "free volunteer", "pro bono"]
    )
    if pref == REWARD_TYPE_UNPAID or (pref == "auto" and is_unpaid_text):
        return {
            "reward_type": REWARD_TYPE_UNPAID,
            "reward_amount": None,
            "reward_currency": None,
            "reward_description": None,
            "reward_eligibility": "Early access to upcoming features and direct product influence.",
        }

    # Detect explicit monetary amounts & currencies
    monetary_amount: Optional[float] = None
    monetary_currency: Optional[str] = None

    currency_patterns = [
        (r"(?:₹|rs\.?|inr)\s*([0-9]+(?:\.[0-9]{1,2})?)", "INR"),
        (r"([0-9]+(?:\.[0-9]{1,2})?)\s*(?:inr|rupees)\b", "INR"),
        (r"\$\s*([0-9]+(?:\.[0-9]{1,2})?)", "USD"),
        (r"([0-9]+(?:\.[0-9]{1,2})?)\s*(?:usd|dollars?)\b", "USD"),
        (r"€\s*([0-9]+(?:\.[0-9]{1,2})?)", "EUR"),
        (r"([0-9]+(?:\.[0-9]{1,2})?)\s*(?:eur|euros?)\b", "EUR"),
        (r"£\s*([0-9]+(?:\.[0-9]{1,2})?)", "GBP"),
        (r"([0-9]+(?:\.[0-9]{1,2})?)\s*(?:gbp|pounds?)\b", "GBP"),
    ]
    for pat, iso in currency_patterns:
        m = re.search(pat, text_lower)
        if m:
            val = float(m.group(1))
            if val > 0:
                monetary_amount = round(val, 2)
                monetary_currency = iso
                break

    # Detect perk keywords / clause
    perk_keywords = [
        "perk", "perks", "subscription", "pro plan", "premium", "license", "licence",
        "free access", "lifetime", "swag", "merch", "t-shirt", "hoodie", "voucher",
        "gift card", "credits", "discount", "coupon", "early adopter", "badge",
        "certificate", "internship", "founder call", "mentorship",
    ]
    has_perk_signal = any(k in text_lower for k in perk_keywords)

    # Extract perk phrasing if present
    extracted_perk_desc: Optional[str] = None
    perk_match = re.search(
        r"(?:perks?|reward(?:s)?|incentive(?:s)?)\s*[:\-]\s*([^\n]+)",
        text,
        flags=re.IGNORECASE,
    )
    if perk_match:
        extracted_perk_desc = perk_match.group(1).strip().rstrip(".")
    elif has_perk_signal:
        # Capture sentence or phrase containing a perk keyword
        sentences = re.split(r"(?<=[.!?\n])\s+", text)
        for sent in sentences:
            s_lower = sent.lower()
            if any(k in s_lower for k in perk_keywords):
                cleaned_sent = sent.strip().rstrip(".")
                if len(cleaned_sent) >= 6:
                    extracted_perk_desc = cleaned_sent[:300]
                    break

    # Decide reward type
    if pref == REWARD_TYPE_PERK or (pref == "auto" and has_perk_signal and monetary_amount is None):
        perk_desc = extracted_perk_desc or "Free 6-month Pro subscription license + Early Adopter recognition"
        return {
            "reward_type": REWARD_TYPE_PERK,
            "reward_amount": None,
            "reward_currency": None,
            "reward_description": perk_desc,
            "reward_eligibility": "Awarded upon completing all required testing tasks and submitting structured feedback.",
        }

    if pref == REWARD_TYPE_MONETARY or monetary_amount is not None:
        inferred_india = any(w in text_lower for w in ["india", "upi", "inr", "₹", "rupee", "bengaluru", "mumbai", "delhi"])
        final_currency = monetary_currency or ("INR" if inferred_india else "USD")
        final_amount = monetary_amount if monetary_amount is not None else (500.0 if final_currency == "INR" else 25.0)
        eligibility = "Disbursed after completing required tasks and submitting verified feedback."
        if extracted_perk_desc and has_perk_signal:
            eligibility = f"{eligibility} Bonus perk: {extracted_perk_desc}"
        return {
            "reward_type": REWARD_TYPE_MONETARY,
            "reward_amount": final_amount,
            "reward_currency": final_currency,
            "reward_description": None,
            "reward_eligibility": eligibility,
        }

    # Default auto fallback when neither perks nor money explicitly stated
    inferred_india = any(w in text_lower for w in ["india", "upi", "inr", "bengaluru", "mumbai", "delhi"])
    default_currency = "INR" if inferred_india else "USD"
    default_amount = 500 if default_currency == "INR" else 25
    return {
        "reward_type": REWARD_TYPE_MONETARY,
        "reward_amount": default_amount,
        "reward_currency": default_currency,
        "reward_description": f"{default_currency} {default_amount} completion bounty for approved feedback reports",
        "reward_eligibility": "Paid upon completing required testing tasks and verified feedback submission.",
    }


def _detect_product_type(prompt: str) -> str:
    """Detect product_type from ALLOWED_PRODUCT_TYPES based on prompt text."""
    text_lower = (prompt or "").lower()
    if any(w in text_lower for w in ["api", "sdk", "cli", "terminal", "webhook", "developer tool"]):
        return "API / Developer Tool"
    if any(w in text_lower for w in ["ios app", "iphone app", "ipad app", "testflight", "swiftui"]):
        return "iOS App"
    if any(w in text_lower for w in ["android app", "apk", "play store", "kotlin"]):
        return "Android App"
    if any(w in text_lower for w in ["desktop app", "electron", "windows app", "mac app", "macos app"]):
        return "Desktop App"
    if "ios" in text_lower and "web" not in text_lower and "browser" not in text_lower:
        return "iOS App"
    if "android" in text_lower and "web" not in text_lower and "browser" not in text_lower:
        return "Android App"
    return "Web App"


def architect_campaign_from_prompt(
    prompt: str,
    product_url: Optional[str] = None,
    startup_name: Optional[str] = None,
    reward_preference: Optional[str] = None,
) -> Dict[str, Any]:
    """Generate a complete, validated campaign draft configuration using AI."""
    clean_prompt = (prompt or "").strip()
    extracted_url = _extract_url_from_prompt(clean_prompt)
    s_name = (startup_name or _extract_startup_name_from_prompt(clean_prompt) or "Startup Product").strip()
    p_url = (product_url or extracted_url or "https://app.example.com").strip()

    if is_gemini_configured() and clean_prompt:
        llm_result = _generate_gemini_campaign(
            clean_prompt,
            p_url,
            s_name,
            reward_preference=reward_preference,
        )
        if llm_result:
            return _normalize_campaign_draft(
                llm_result,
                clean_prompt=clean_prompt,
                product_url=p_url,
                startup_name=s_name,
                reward_preference=reward_preference,
            )

    raw_heuristic = _generate_heuristic_campaign(
        clean_prompt,
        p_url,
        s_name,
        reward_preference=reward_preference,
    )
    return _normalize_campaign_draft(
        raw_heuristic,
        clean_prompt=clean_prompt,
        product_url=p_url,
        startup_name=s_name,
        reward_preference=reward_preference,
    )


def _normalize_campaign_draft(
    data: Dict[str, Any],
    clean_prompt: str,
    product_url: str,
    startup_name: str,
    reward_preference: Optional[str] = None,
) -> Dict[str, Any]:
    """Sanitize and normalize AI output so it always satisfies Campaign schema & DB rules."""
    title = str(data.get("title") or f"{startup_name}: Beta Testing Campaign").strip()
    if len(title) < 3:
        title = f"{startup_name}: Beta Testing Campaign"
    title = title[:200]

    summary = str(data.get("summary") or f"Test the core user workflows and UX of {startup_name}.").strip()
    summary = summary[:255]

    description = str(
        data.get("description")
        or f"Welcome to the {startup_name} beta campaign. Follow the structured tasks and share detailed feedback."
    ).strip()
    if len(description) < 10:
        description = f"Welcome to the {startup_name} beta campaign. {description}"

    prod_type = str(data.get("product_type") or _detect_product_type(clean_prompt)).strip()
    if prod_type not in ALLOWED_PRODUCT_TYPES:
        prod_type = "Web App"

    access_instructions = str(
        data.get("access_instructions")
        or f"1. Open the product build at: {product_url}\n2. Sign up using a test account.\n3. Document any bugs or UX friction."
    ).strip()
    if len(access_instructions) < 10:
        access_instructions = f"Access the build at {product_url} and follow the testing steps."

    # Normalize testing tasks (1..20)
    raw_tasks = data.get("testing_tasks") or []
    tasks: List[Dict[str, Any]] = []
    for idx, t in enumerate(raw_tasks[:20], start=1):
        if not isinstance(t, dict):
            continue
        t_title = str(t.get("title") or f"Testing Task {idx}").strip()[:200]
        if len(t_title) < 2:
            t_title = f"Testing Task {idx}"
        tasks.append(
            {
                "id": str(t.get("id") or f"task-{uuid.uuid4().hex[:6]}"),
                "title": t_title,
                "description": str(t.get("description")).strip() if t.get("description") else None,
                "is_required": bool(t.get("is_required", True)),
                "order": int(t.get("order") or idx),
            }
        )
    if not tasks:
        tasks = [
            {
                "id": f"task-{uuid.uuid4().hex[:6]}",
                "title": "Onboarding & Core Flow Verification",
                "description": "Complete sign-up and run through the primary workflow.",
                "is_required": True,
                "order": 1,
            }
        ]

    # Normalize screening questions (0..10)
    raw_questions = data.get("screening_questions") or []
    questions: List[Dict[str, Any]] = []
    for q in raw_questions[:10]:
        if not isinstance(q, dict):
            continue
        q_prompt = str(q.get("prompt") or "").strip()[:300]
        if len(q_prompt) < 3:
            continue
        q_type = str(q.get("question_type") or "text").strip().lower()
        if q_type not in {"text", "single_choice", "boolean"}:
            q_type = "text"
        options = [str(o).strip() for o in (q.get("options") or []) if str(o).strip()]
        if q_type == "single_choice" and len(options) < 2:
            options = ["Yes, regularly", "Occasionally", "First time"]
        elif q_type == "boolean":
            options = ["Yes", "No"]
        elif q_type == "text":
            options = []
        questions.append(
            {
                "id": str(q.get("id") or f"sq-{uuid.uuid4().hex[:6]}"),
                "prompt": q_prompt,
                "question_type": q_type,
                "is_required": bool(q.get("is_required", True)),
                "options": options[:10],
            }
        )

    # Normalize target audience, merging extracted skills/devices if missing
    raw_aud = data.get("target_audience") if isinstance(data.get("target_audience"), dict) else {}
    extracted_skills = _extract_skills(clean_prompt)
    aud_skills = [str(s).strip() for s in (raw_aud.get("skills") or []) if str(s).strip()]
    for sk in extracted_skills:
        if sk.lower() not in {x.lower() for x in aud_skills}:
            aud_skills.append(sk)
    if not aud_skills:
        aud_skills = ["UI/UX Feedback", "QA Testing"]

    aud_interests = [str(i).strip() for i in (raw_aud.get("interests") or []) if str(i).strip()]
    for intr in _extract_interests(clean_prompt):
        if intr.lower() not in {x.lower() for x in aud_interests}:
            aud_interests.append(intr)
    if not aud_interests:
        aud_interests = ["Productivity"]

    aud_devices = [str(d).strip() for d in (raw_aud.get("devices") or []) if str(d).strip()]
    if not aud_devices:
        aud_devices = _extract_devices(clean_prompt, prod_type)

    aud_countries = [str(c).strip() for c in (raw_aud.get("countries") or []) if str(c).strip()]
    if not aud_countries:
        aud_countries = _extract_countries(clean_prompt)

    exp_level = str(raw_aud.get("experience_level") or _extract_experience_level(clean_prompt)).strip()
    if exp_level not in {"Beginner", "Intermediate", "Advanced"}:
        exp_level = _extract_experience_level(clean_prompt)

    aud_notes = str(
        raw_aud.get("notes")
        or "Testers who provide clear reproduction steps and screen recordings will be prioritized."
    ).strip()

    # Capacity
    try:
        max_testers = int(data.get("max_testers") or _extract_max_testers(clean_prompt))
    except (TypeError, ValueError):
        max_testers = 25
    max_testers = max(1, min(100000, max_testers))

    # Reward normalization honoring Campaign schema rules
    reward_type = str(data.get("reward_type") or "").strip().lower()
    if reward_preference and reward_preference != "auto":
        reward_type = reward_preference.strip().lower()
    if reward_type not in ALLOWED_REWARD_TYPES:
        reward_type = REWARD_TYPE_MONETARY

    reward_amount: Optional[float] = None
    reward_currency: Optional[str] = None
    reward_description: Optional[str] = (
        str(data.get("reward_description")).strip() if data.get("reward_description") else None
    )
    reward_eligibility: Optional[str] = (
        str(data.get("reward_eligibility")).strip() if data.get("reward_eligibility") else None
    )

    if reward_type == REWARD_TYPE_MONETARY:
        raw_amt = data.get("reward_amount")
        try:
            amt_val = float(raw_amt) if raw_amt is not None else 25.0
        except (TypeError, ValueError):
            amt_val = 25.0
        if amt_val <= 0:
            amt_val = 25.0
        reward_amount = int(amt_val) if float(amt_val).is_integer() else round(amt_val, 2)
        reward_currency = _normalize_currency(data.get("reward_currency")) or "USD"
        if not reward_eligibility:
            reward_eligibility = "Paid upon completing required tasks and approved feedback verification."
    elif reward_type == REWARD_TYPE_PERK:
        reward_amount = None
        reward_currency = None
        if not reward_description:
            reward_description = "Free 6-month Pro Plan subscription & Early Adopter badge"
        if not reward_eligibility:
            reward_eligibility = "Awarded after completing all required testing tasks and feedback submission."
    else:
        reward_type = REWARD_TYPE_UNPAID
        reward_amount = None
        reward_currency = None

    app_deadline, start_date, end_date = _extract_schedule_dates(clean_prompt)

    return {
        "title": title,
        "summary": summary,
        "description": description,
        "product_type": prod_type,
        "product_url": product_url,
        "access_instructions": access_instructions,
        "testing_tasks": tasks,
        "screening_questions": questions,
        "target_audience": {
            "skills": aud_skills,
            "interests": aud_interests,
            "experience_level": exp_level,
            "devices": aud_devices,
            "countries": aud_countries,
            "notes": aud_notes,
        },
        "max_testers": max_testers,
        "application_deadline": data.get("application_deadline") or app_deadline,
        "testing_start_date": data.get("testing_start_date") or start_date,
        "testing_end_date": data.get("testing_end_date") or end_date,
        "reward_type": reward_type,
        "reward_amount": reward_amount,
        "reward_currency": reward_currency,
        "reward_description": reward_description,
        "reward_eligibility": reward_eligibility,
        "engine_used": data.get("engine_used") or "TryLo Local Campaign Architect Engine",
        "architected_at": data.get("architected_at") or datetime.now(timezone.utc),
    }


def _generate_heuristic_campaign(
    clean_prompt: str,
    product_url: str,
    startup_name: str,
    reward_preference: Optional[str] = None,
) -> Dict[str, Any]:
    """Deterministic prompt-aware campaign architect & onboarding parser."""
    text_lower = clean_prompt.lower()

    # Detect domain archetype
    is_ecommerce = any(w in text_lower for w in ["shop", "store", "cart", "checkout", "ecommerce", "e-commerce", "retail", "shopify"])
    is_fintech = any(w in text_lower for w in ["finance", "fintech", "payment", "bank", "invest", "crypto", "expense", "wallet", "invoice", "money", "upi"])
    is_devtool = any(w in text_lower for w in ["api", "sdk", "developer", "terminal", "cli", "webhook", "database", "devtools"])
    is_health = any(w in text_lower for w in ["health", "fitness", "doctor", "telehealth", "patient", "medical", "workout", "wellness"])
    is_ai_saas = any(w in text_lower for w in ["ai ", "ai-", "llm", "copilot", "chatbot", "agent", "saas", "analytics", "dashboard", "workflow"])

    prod_type = _detect_product_type(clean_prompt)
    extracted_skills = _extract_skills(clean_prompt)
    extracted_interests = _extract_interests(clean_prompt)
    extracted_devices = _extract_devices(clean_prompt, prod_type)
    extracted_countries = _extract_countries(clean_prompt)
    experience_level = _extract_experience_level(clean_prompt)
    max_testers = _extract_max_testers(clean_prompt)
    reward_cfg = _extract_reward_config(clean_prompt, reward_preference=reward_preference)

    if is_ecommerce:
        title = f"{startup_name}: Storefront & Checkout Beta"
        summary = "Test product discovery, cart adjustments, promo code application, and checkout flow."
        description = (
            f"Welcome to the {startup_name} beta test! We are validating our customer storefront experience.\n\n"
            f"Focus from founder brief: {clean_prompt[:320]}"
        )
        tasks = [
            {
                "id": f"task-{uuid.uuid4().hex[:6]}",
                "title": "Explore Product Catalog & Filter by Category",
                "description": "Browse the main catalog, apply at least 2 filter facets, and select a product.",
                "is_required": True,
                "order": 1,
            },
            {
                "id": f"task-{uuid.uuid4().hex[:6]}",
                "title": "Add Items to Cart & Test Promo Code",
                "description": "Add 2 different products to your cart. Test quantity edits and discount code entry.",
                "is_required": True,
                "order": 2,
            },
            {
                "id": f"task-{uuid.uuid4().hex[:6]}",
                "title": "Complete Sandbox Payment Checkout",
                "description": "Proceed through checkout using sandbox test credentials and verify order confirmation.",
                "is_required": True,
                "order": 3,
            },
            {
                "id": f"task-{uuid.uuid4().hex[:6]}",
                "title": "Order History & Mobile Responsiveness Check",
                "description": "Verify order totals in account history and check layout on mobile viewports.",
                "is_required": False,
                "order": 4,
            },
        ]
        screening_questions = [
            {
                "id": f"sq-{uuid.uuid4().hex[:6]}",
                "prompt": "How frequently do you make online purchases on independent e-commerce sites?",
                "question_type": "single_choice",
                "is_required": True,
                "options": ["Weekly", "Monthly", "Rarely", "Never"],
            },
            {
                "id": f"sq-{uuid.uuid4().hex[:6]}",
                "prompt": "Will you test this storefront on both desktop and mobile viewports?",
                "question_type": "boolean",
                "is_required": True,
                "options": ["Yes", "No"],
            },
        ]
        default_skills = ["UI/UX Feedback", "E-commerce Testing", "Mobile App Testing"]
        default_interests = ["E-commerce", "Productivity"]

    elif is_fintech:
        title = f"{startup_name}: Financial Dashboard & Transaction Flow"
        summary = "Audit transaction logging, account linking, expense tagging, and export reliability."
        description = (
            f"Help us pressure-test {startup_name}'s financial workflows, validation accuracy, and reporting clarity.\n\n"
            f"Founder brief: {clean_prompt[:320]}"
        )
        tasks = [
            {
                "id": f"task-{uuid.uuid4().hex[:6]}",
                "title": "Authenticate & Connect Sandbox Account",
                "description": "Log in using the provided test account and initiate the sandbox account connection flow.",
                "is_required": True,
                "order": 1,
            },
            {
                "id": f"task-{uuid.uuid4().hex[:6]}",
                "title": "Categorize & Tag 3 Transactions",
                "description": "Locate transactions in the ledger table, apply custom tags, and test search filtering.",
                "is_required": True,
                "order": 2,
            },
            {
                "id": f"task-{uuid.uuid4().hex[:6]}",
                "title": "Generate & Export Monthly Analytics CSV",
                "description": "Navigate to analytics, adjust the date range picker, and export the summary report.",
                "is_required": True,
                "order": 3,
            },
        ]
        screening_questions = [
            {
                "id": f"sq-{uuid.uuid4().hex[:6]}",
                "prompt": "Do you use personal or business finance software regularly?",
                "question_type": "single_choice",
                "is_required": True,
                "options": ["Daily", "Weekly", "Occasionally", "Never"],
            },
            {
                "id": f"sq-{uuid.uuid4().hex[:6]}",
                "prompt": "What OS and browser or mobile device will you use for testing?",
                "question_type": "text",
                "is_required": True,
                "options": [],
            },
        ]
        default_skills = ["QA Testing", "Fintech Testing", "Performance Testing"]
        default_interests = ["Fintech", "Productivity"]

    elif is_devtool:
        prod_type = "API / Developer Tool"
        title = f"{startup_name}: Developer API & Integration Sandbox"
        summary = "Test developer onboarding, API key generation, documentation clarity, and sandbox requests."
        description = (
            f"We are inviting developers and technical testers to evaluate {startup_name}.\n\n"
            f"Founder brief: {clean_prompt[:320]}"
        )
        tasks = [
            {
                "id": f"task-{uuid.uuid4().hex[:6]}",
                "title": "Generate Developer API Key in Portal",
                "description": "Log into the developer portal, create a scoped API key, and verify key permissions.",
                "is_required": True,
                "order": 1,
            },
            {
                "id": f"task-{uuid.uuid4().hex[:6]}",
                "title": "Execute Quickstart Endpoint via Curl or Postman",
                "description": "Run the quickstart curl command from the docs and inspect the response schema.",
                "is_required": True,
                "order": 2,
            },
            {
                "id": f"task-{uuid.uuid4().hex[:6]}",
                "title": "Simulate Error Payload & Inspect Status Codes",
                "description": "Send an invalid request body and verify clean 4xx validation error responses.",
                "is_required": True,
                "order": 3,
            },
        ]
        screening_questions = [
            {
                "id": f"sq-{uuid.uuid4().hex[:6]}",
                "prompt": "How comfortable are you with REST APIs, Postman, and CLI tools?",
                "question_type": "single_choice",
                "is_required": True,
                "options": ["Advanced / Daily Developer", "Intermediate", "Beginner", "Non-technical"],
            },
            {
                "id": f"sq-{uuid.uuid4().hex[:6]}",
                "prompt": "What programming languages or API stacks do you work with?",
                "question_type": "text",
                "is_required": True,
                "options": [],
            },
        ]
        default_skills = ["API Testing", "Python", "JavaScript/TypeScript", "QA Testing"]
        default_interests = ["Developer Tools", "AI / Machine Learning"]

    elif is_health:
        title = f"{startup_name}: Health & Wellness Usability Beta"
        summary = f"Evaluate onboarding, habit/activity tracking, and daily engagement flows in {startup_name}."
        description = (
            f"Help shape {startup_name} before public launch by testing our core wellness workflows and reporting UX friction.\n\n"
            f"Founder brief: {clean_prompt[:320]}"
        )
        tasks = [
            {
                "id": f"task-{uuid.uuid4().hex[:6]}",
                "title": "Complete Health Profile & Goal Setup",
                "description": "Sign up and complete the onboarding personalization questionnaire.",
                "is_required": True,
                "order": 1,
            },
            {
                "id": f"task-{uuid.uuid4().hex[:6]}",
                "title": "Log Daily Activity & Review Insights",
                "description": "Log at least 2 entries and verify dashboard progress calculations.",
                "is_required": True,
                "order": 2,
            },
            {
                "id": f"task-{uuid.uuid4().hex[:6]}",
                "title": "Test Reminders & Notification Preferences",
                "description": "Configure reminder times and check mobile/web layout readability.",
                "is_required": False,
                "order": 3,
            },
        ]
        screening_questions = [
            {
                "id": f"sq-{uuid.uuid4().hex[:6]}",
                "prompt": "Do you currently use any health, fitness, or habit tracking apps?",
                "question_type": "boolean",
                "is_required": True,
                "options": ["Yes", "No"],
            },
            {
                "id": f"sq-{uuid.uuid4().hex[:6]}",
                "prompt": "Which device will you primarily test on?",
                "question_type": "single_choice",
                "is_required": True,
                "options": ["iOS", "Android", "Web Browser"],
            },
        ]
        default_skills = ["UI/UX Feedback", "Mobile App Testing", "QA Testing"]
        default_interests = ["Health & Fitness", "Productivity"]

    else:
        suffix = "AI & Workflow Beta" if is_ai_saas else "Usability & Core Workflow Beta"
        title = f"{startup_name}: {suffix}"
        summary = f"Test the end-to-end user experience of {startup_name}, from onboarding to core feature execution."
        description = (
            f"Welcome to the {startup_name} testing program! We are validating core functionality, user intuition, "
            "and edge-case stability before opening public signups.\n\n"
            + (f"Campaign Scope: {clean_prompt[:360]}\n\n" if clean_prompt else "")
            + "Please follow the structured tasks below and record any UI friction, unhandled errors, or confusing UX."
        )
        tasks = [
            {
                "id": f"task-{uuid.uuid4().hex[:6]}",
                "title": "Account Creation & Guided Onboarding",
                "description": "Register a new test account and complete the initial setup flow.",
                "is_required": True,
                "order": 1,
            },
            {
                "id": f"task-{uuid.uuid4().hex[:6]}",
                "title": "Execute Primary Workflow Action",
                "description": "Interact with the main product feature described in the brief. Note any latency or UI glitches.",
                "is_required": True,
                "order": 2,
            },
            {
                "id": f"task-{uuid.uuid4().hex[:6]}",
                "title": "Settings, Edge Cases & Persistence Check",
                "description": "Test empty/invalid inputs, toggle preferences, and verify state persists on page refresh.",
                "is_required": False,
                "order": 3,
            },
        ]
        screening_questions = [
            {
                "id": f"sq-{uuid.uuid4().hex[:6]}",
                "prompt": "Which primary device and operating system will you use to conduct your test?",
                "question_type": "single_choice",
                "is_required": True,
                "options": ["Desktop (Chrome/Firefox/Safari)", "Mobile iOS", "Mobile Android", "Tablet/iPad"],
            },
            {
                "id": f"sq-{uuid.uuid4().hex[:6]}",
                "prompt": "Do you agree to record a short screen walkthrough if you encounter a blocker bug?",
                "question_type": "boolean",
                "is_required": True,
                "options": ["Yes", "No"],
            },
        ]
        default_skills = ["UI/UX Feedback", "QA Testing"]
        default_interests = ["AI / Machine Learning", "Productivity"] if is_ai_saas else ["Productivity", "Social"]

    # Merge explicit prompt skills with domain defaults without duplicates
    merged_skills = list(extracted_skills)
    for ds in default_skills:
        if ds.lower() not in {s.lower() for s in merged_skills}:
            merged_skills.append(ds)

    merged_interests = list(extracted_interests)
    for di in default_interests:
        if di.lower() not in {i.lower() for i in merged_interests}:
            merged_interests.append(di)

    # Add skill-specific screening question if specialized skills were requested
    if any(sk in merged_skills for sk in ["Security Audit", "Performance Testing", "Accessibility (A11y)", "React", "Python"]):
        highlighted = [sk for sk in merged_skills if sk not in {"UI/UX Feedback", "QA Testing"}][:3]
        if highlighted and len(screening_questions) < 4:
            screening_questions.append(
                {
                    "id": f"sq-{uuid.uuid4().hex[:6]}",
                    "prompt": f"Briefly describe your hands-on experience with {', '.join(highlighted)}.",
                    "question_type": "text",
                    "is_required": True,
                    "options": [],
                }
            )

    # Add targeted task if prompt mentions specific focus areas not already covered
    if "security" in text_lower and not any("security" in t["title"].lower() for t in tasks):
        tasks.append(
            {
                "id": f"task-{uuid.uuid4().hex[:6]}",
                "title": "Authentication & Input Security Verification",
                "description": "Test auth boundaries, session logout, and form input sanitization for edge-case vulnerabilities.",
                "is_required": True,
                "order": len(tasks) + 1,
            }
        )
    if any(w in text_lower for w in ["accessibility", "a11y", "keyboard", "contrast"]) and not any("accessibility" in t["title"].lower() for t in tasks):
        tasks.append(
            {
                "id": f"task-{uuid.uuid4().hex[:6]}",
                "title": "Keyboard Navigation & Accessibility Audit",
                "description": "Navigate core screens using Tab/Shift+Tab and inspect contrast, focus rings, and labels.",
                "is_required": True,
                "order": len(tasks) + 1,
            }
        )

    access_instructions = (
        f"1. Access the test build at: {product_url}\n"
        "2. Sandbox / Beta Credentials:\n"
        "   - Email: beta-tester@trylo.io\n"
        "   - Password: TestPassword2026!\n"
        "3. If prompted for an invite code, enter: 'TRYLO-BETA-ACCESS'\n"
        "4. Note: Use sandbox/test data only during testing."
    )

    return {
        "title": title,
        "summary": summary,
        "description": description,
        "product_type": prod_type,
        "product_url": product_url,
        "access_instructions": access_instructions,
        "testing_tasks": tasks,
        "screening_questions": screening_questions,
        "target_audience": {
            "skills": merged_skills,
            "interests": merged_interests,
            "experience_level": experience_level,
            "devices": extracted_devices,
            "countries": extracted_countries,
            "notes": "Testers who provide detailed reproduction steps and screen recordings will be prioritized.",
        },
        "max_testers": max_testers,
        "reward_type": reward_cfg["reward_type"],
        "reward_amount": reward_cfg["reward_amount"],
        "reward_currency": reward_cfg["reward_currency"],
        "reward_description": reward_cfg["reward_description"],
        "reward_eligibility": reward_cfg["reward_eligibility"],
        "engine_used": "TryLo Local Campaign Architect Engine",
        "architected_at": datetime.now(timezone.utc),
    }


def _generate_gemini_campaign(
    prompt: str,
    product_url: str,
    startup_name: str,
    reward_preference: Optional[str] = None,
) -> Optional[Dict[str, Any]]:
    """Generate campaign configuration using Google Gemini."""
    reward_hint = (
        f"Reward preference override: {reward_preference}."
        if reward_preference and reward_preference != "auto"
        else "Infer reward_type ('perk', 'monetary', or 'unpaid') directly from the founder prompt."
    )
    llm_prompt = f"""You are the TryLo AI Campaign Onboarding Architect. Create a complete, highly structured beta testing campaign for this product from the founder's prompt:

Product/Startup: {startup_name}
Target URL: {product_url}
Founder Prompt (Campaign, Skills, Perks/Rewards, Audience): {prompt}
{reward_hint}

Rules:
- reward_type MUST be one of: "monetary", "perk", "unpaid".
- If reward_type is "monetary", reward_amount MUST be > 0 and reward_currency MUST be a 3-letter uppercase ISO code (e.g. "USD", "INR", "EUR", "GBP").
- If reward_type is "perk", reward_amount MUST be null, reward_currency MUST be null, and reward_description MUST clearly describe the perk/subscription/swag.
- If reward_type is "unpaid", reward_amount MUST be null and reward_currency MUST be null.
- Extract ALL required skills mentioned in the prompt into target_audience.skills.

Output strictly valid JSON with no markdown backticks, conforming to:
{{
  "title": "<Concise campaign title>",
  "summary": "<1-2 sentence pitch for testers, max 250 chars>",
  "description": "<Detailed markdown campaign instructions>",
  "product_type": "Web App" | "iOS App" | "Android App" | "API / Developer Tool" | "Desktop App" | "Other",
  "access_instructions": "<Step-by-step access instructions with sandbox credentials>",
  "testing_tasks": [
    {{"id": "task-1", "title": "<task 1 title>", "description": "<step by step instructions>", "is_required": true, "order": 1}},
    {{"id": "task-2", "title": "<task 2 title>", "description": "<step by step instructions>", "is_required": true, "order": 2}},
    {{"id": "task-3", "title": "<task 3 title>", "description": "<step by step instructions>", "is_required": true, "order": 3}}
  ],
  "screening_questions": [
    {{"id": "sq-1", "prompt": "<question prompt>", "question_type": "single_choice", "is_required": true, "options": ["Option A", "Option B"]}},
    {{"id": "sq-2", "prompt": "<question prompt>", "question_type": "text", "is_required": true, "options": []}}
  ],
  "target_audience": {{
    "skills": ["UI/UX Feedback", "QA Testing"],
    "interests": ["Productivity"],
    "experience_level": "Beginner" | "Intermediate" | "Advanced",
    "devices": ["Web Browser"],
    "countries": ["India", "Global"],
    "notes": "<Tester instructions>"
  }},
  "max_testers": 25,
  "reward_type": "monetary" | "perk" | "unpaid",
  "reward_amount": 25,
  "reward_currency": "USD",
  "reward_description": null,
  "reward_eligibility": "<Clear qualification terms>"
}}"""

    system_instruction = "You are a product management and QA automation expert generating structured beta testing campaigns. Return only raw valid JSON."
    response = generate_text_with_gemini(llm_prompt, system_instruction=system_instruction)
    if not response:
        return None

    try:
        clean_json = response.strip()
        if clean_json.startswith("```json"):
            clean_json = clean_json[7:]
        elif clean_json.startswith("```"):
            clean_json = clean_json[3:]
        if clean_json.endswith("```"):
            clean_json = clean_json[:-3]

        data = json.loads(clean_json.strip())
        data["product_url"] = product_url
        data["engine_used"] = "Google Gemini 1.5 Flash (TryLo AI Campaign Architect)"
        data["architected_at"] = datetime.now(timezone.utc)
        return data
    except Exception:
        return None


def summarize_ai_onboarding_decisions(draft: Dict[str, Any]) -> List[str]:
    """Generate concise human-readable notes summarizing what AI configured."""
    notes: List[str] = []
    aud = draft.get("target_audience") or {}
    skills = aud.get("skills") or []
    devices = aud.get("devices") or []
    tasks = draft.get("testing_tasks") or []
    questions = draft.get("screening_questions") or []

    notes.append(f"Product format: {draft.get('product_type') or 'Web App'} (max {draft.get('max_testers') or 25} testers)")
    if skills:
        notes.append(f"Required skills: {', '.join(skills[:6])}")
    if devices:
        notes.append(f"Target platforms: {', '.join(devices)}")

    rtype = draft.get("reward_type")
    if rtype == REWARD_TYPE_PERK:
        notes.append(f"Perk reward: {draft.get('reward_description') or 'Custom tester perk'}")
    elif rtype == REWARD_TYPE_MONETARY:
        notes.append(
            f"Monetary bounty: {draft.get('reward_currency') or 'USD'} {draft.get('reward_amount')} per verified tester"
        )
    else:
        notes.append("Reward model: Unpaid / Early-access volunteer beta")

    notes.append(
        f"Generated {len(tasks)} structured testing tasks & {len(questions)} applicant screening questions"
    )
    return notes

"""Startup Logo Validation, PostgreSQL Binary Storage, Schema Sync, and Vector Brand Emblem Service."""

import html
import logging
import re
import time
from pathlib import Path
from typing import Optional, Tuple
import sqlalchemy as sa
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.models.feedback_video import FeedbackVideo
from app.models.startup import Startup

logger = logging.getLogger("trylo.startup_logo")

STARTUP_LOGO_ASSETS_DIR = Path(__file__).resolve().parents[2] / "assets" / "startup_logos"

MAX_LOGO_FILE_BYTES = 2 * 1024 * 1024  # 2 MB
ALLOWED_LOGO_MIME_TYPES = {
    "image/png",
    "image/jpeg",
    "image/jpg",
    "image/webp",
    "image/gif",
    "image/svg+xml",
}

BROKEN_PLACEHOLDER_MARKERS = (
    "phototourl.com",
    "example.com",
    "femmecare.health/logo.png",
    "https://test.png",
)

# Distinct harmonious palettes for generated startup brand emblems
_EMBLEM_THEMES = [
    ("#07545A", "#087C80", "#D7EFEB", "#FFFFFF"),
    ("#0F3D3E", "#12947F", "#E6F7F0", "#FFFFFF"),
    ("#102A35", "#0B6E75", "#BCE1DA", "#FFFFFF"),
    ("#1E3A5F", "#2B6CB0", "#DBEAFE", "#FFFFFF"),
    ("#3F2E56", "#6B46C1", "#EDE9FE", "#FFFFFF"),
    ("#1B4332", "#2D6A4F", "#D8F3DC", "#FFFFFF"),
]


def is_placeholder_or_missing_logo(logo_url: Optional[str]) -> bool:
    """Return True if logo_url is empty or points to an unusable placeholder domain."""
    if not logo_url or not logo_url.strip():
        return True
    lowered = logo_url.strip().lower()
    return any(marker in lowered for marker in BROKEN_PLACEHOLDER_MARKERS)


def validate_uploaded_logo_bytes(raw_bytes: bytes, content_type: Optional[str]) -> Tuple[bytes, str]:
    """
    Validate uploaded startup logo binary bytes and normalize MIME type.
    Inspects image signatures to prevent invalid or unsafe uploads.
    """
    if not raw_bytes:
        raise ValueError("Uploaded logo file is empty.")
    if len(raw_bytes) > MAX_LOGO_FILE_BYTES:
        raise ValueError("Logo file size must not exceed 2 MB.")

    normalized_ct = (content_type or "").split(";")[0].strip().lower()
    if normalized_ct == "image/jpg":
        normalized_ct = "image/jpeg"

    # Magic-byte verification
    if raw_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
        return raw_bytes, "image/png"
    if raw_bytes.startswith(b"\xff\xd8\xff"):
        return raw_bytes, "image/jpeg"
    if len(raw_bytes) >= 12 and raw_bytes[:4] == b"RIFF" and raw_bytes[8:12] == b"WEBP":
        return raw_bytes, "image/webp"
    if raw_bytes.startswith((b"GIF87a", b"GIF89a")):
        return raw_bytes, "image/gif"

    # SVG inspection (strip script/event handlers)
    if normalized_ct == "image/svg+xml" or b"<svg" in raw_bytes[:512].lower():
        try:
            text = raw_bytes.decode("utf-8").strip()
        except UnicodeDecodeError as exc:
            raise ValueError("Invalid SVG encoding; expected UTF-8.") from exc
        lowered = text.lower()
        if "<svg" not in lowered:
            raise ValueError("Uploaded SVG file does not contain a valid <svg> root element.")
        if "<script" in lowered or re.search(r"\bon[a-z]+\s*=", lowered):
            raise ValueError("SVG logo cannot contain embedded scripts or inline event handlers.")
        return text.encode("utf-8"), "image/svg+xml"

    if normalized_ct in ALLOWED_LOGO_MIME_TYPES:
        raise ValueError("File contents do not match a valid PNG, JPEG, WebP, GIF, or SVG image.")
    raise ValueError("Unsupported image format. Upload PNG, JPG, WebP, GIF, or SVG.")


def persist_startup_logo_bytes(startup: Startup, raw_bytes: bytes, content_type: str, db: Session) -> Startup:
    """Save binary logo bytes into PostgreSQL and update cache-busted API logo URL."""
    startup.logo_data = raw_bytes
    startup.logo_content_type = content_type
    startup.logo_url = f"/api/startups/{startup.id}/logo?v={int(time.time())}"
    db.commit()
    db.refresh(startup)
    return startup


def _pick_industry_glyph(industry: Optional[str], accent: str, light: str) -> str:
    """Return a clean geometric SVG glyph matched to the startup's industry."""
    ind = (industry or "").lower()
    if any(k in ind for k in ("health", "med", "bio")):
        return (
            f'<rect x="40" y="24" width="16" height="48" rx="5" fill="{light}" opacity="0.92"/>'
            f'<rect x="24" y="40" width="48" height="16" rx="5" fill="{light}" opacity="0.92"/>'
        )
    if any(k in ind for k in ("agri", "green", "sustain", "eco", "food", "pack")):
        return (
            f'<path d="M28 64 C28 36, 52 24, 70 26 C68 48, 56 66, 28 64 Z" fill="{light}" opacity="0.92"/>'
            f'<path d="M32 62 L58 36" stroke="{accent}" stroke-width="4" stroke-linecap="round"/>'
        )
    if any(k in ind for k in ("fin", "pay", "bank", "commerce")):
        return (
            f'<rect x="24" y="50" width="11" height="20" rx="3" fill="{light}" opacity="0.75"/>'
            f'<rect x="42" y="38" width="11" height="32" rx="3" fill="{light}" opacity="0.88"/>'
            f'<rect x="60" y="25" width="11" height="45" rx="3" fill="{light}"/>'
        )
    if any(k in ind for k in ("clean", "ev", "mobil", "energy", "auto")):
        return (
            f'<polygon points="52,20 28,52 46,52 42,76 68,42 50,42" fill="{light}" opacity="0.95"/>'
        )
    if any(k in ind for k in ("ai", "dev", "saas", "tech", "soft", "cloud")):
        return (
            f'<polygon points="48,20 72,34 72,62 48,76 24,62 24,34" fill="none" stroke="{light}" stroke-width="5" stroke-linejoin="round"/>'
            f'<circle cx="48" cy="48" r="10" fill="{light}"/>'
            f'<circle cx="48" cy="20" r="4" fill="{accent}"/>'
            f'<circle cx="72" cy="62" r="4" fill="{accent}"/>'
            f'<circle cx="24" cy="62" r="4" fill="{accent}"/>'
        )
    return (
        f'<polygon points="48,20 74,48 48,76 22,48" fill="{light}" opacity="0.24"/>'
        f'<polygon points="48,28 66,48 48,68 30,48" fill="none" stroke="{light}" stroke-width="4.5" stroke-linejoin="round"/>'
        f'<circle cx="48" cy="48" r="6" fill="{light}"/>'
    )


def generate_startup_emblem_svg(name: str, industry: Optional[str] = None) -> bytes:
    """Generate a crisp vector SVG brand emblem for startups without a custom uploaded image."""
    clean_name = (name or "TryLo").strip()
    seed = sum(ord(ch) * (idx + 1) for idx, ch in enumerate(clean_name))
    primary, secondary, tint, ink = _EMBLEM_THEMES[seed % len(_EMBLEM_THEMES)]

    words = clean_name.split()
    if len(words) >= 2:
        badge_letters = (words[0][0] + words[1][0]).upper()
    else:
        badge_letters = clean_name[:2].upper()
    safe_letters = html.escape(badge_letters)
    glyph = _pick_industry_glyph(industry, primary, tint)

    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96">'
        '<defs>'
        f'<linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">'
        f'<stop offset="0%" stop-color="{primary}"/>'
        f'<stop offset="100%" stop-color="{secondary}"/>'
        '</linearGradient>'
        '</defs>'
        '<rect width="96" height="96" rx="22" fill="url(#bg)"/>'
        f'<circle cx="78" cy="18" r="24" fill="{tint}" opacity="0.12"/>'
        f'<circle cx="16" cy="82" r="20" fill="{ink}" opacity="0.08"/>'
        f'{glyph}'
        f'<rect x="52" y="58" width="34" height="24" rx="8" fill="{primary}" stroke="{tint}" stroke-opacity="0.45" stroke-width="1.5"/>'
        f'<text x="69" y="74" text-anchor="middle" font-family="Plus Jakarta Sans, Inter, sans-serif" '
        f'font-size="11" font-weight="800" fill="{ink}" letter-spacing="0.5">{safe_letters}</text>'
        '</svg>'
    )
    return svg.encode("utf-8")


def ensure_startup_logo_schema(engine: Engine) -> None:
    """
    Idempotently add logo binary storage columns on startups and state on founder_profiles
    so production Render/Supabase deployments stay synchronized with ORM models.
    """
    try:
        inspector = sa.inspect(engine)
        startup_cols = {col["name"]: col for col in inspector.get_columns("startups")}
        profile_cols = {col["name"]: col for col in inspector.get_columns("founder_profiles")}
        tester_profile_cols = {col["name"]: col for col in inspector.get_columns("tester_profiles")}

        dialect = engine.dialect.name
        with engine.begin() as conn:
            if dialect == "postgresql":
                if "logo_data" not in startup_cols:
                    conn.execute(sa.text("ALTER TABLE startups ADD COLUMN IF NOT EXISTS logo_data BYTEA"))
                if "logo_content_type" not in startup_cols:
                    conn.execute(sa.text("ALTER TABLE startups ADD COLUMN IF NOT EXISTS logo_content_type VARCHAR(100)"))
                # Ensure logo_url can hold longer URLs / data URIs
                col_type = str(startup_cols.get("logo_url", {}).get("type", "")).lower()
                if "varchar" in col_type or "character varying" in col_type:
                    conn.execute(sa.text("ALTER TABLE startups ALTER COLUMN logo_url TYPE TEXT"))
                if "state" not in profile_cols:
                    conn.execute(sa.text("ALTER TABLE founder_profiles ADD COLUMN IF NOT EXISTS state VARCHAR(100)"))
                if "state" not in tester_profile_cols:
                    conn.execute(sa.text("ALTER TABLE tester_profiles ADD COLUMN IF NOT EXISTS state VARCHAR(100)"))
            else:
                if "logo_data" not in startup_cols:
                    conn.execute(sa.text("ALTER TABLE startups ADD COLUMN logo_data BLOB"))
                if "logo_content_type" not in startup_cols:
                    conn.execute(sa.text("ALTER TABLE startups ADD COLUMN logo_content_type VARCHAR(100)"))
                if "state" not in profile_cols:
                    conn.execute(sa.text("ALTER TABLE founder_profiles ADD COLUMN state VARCHAR(100)"))
                if "state" not in tester_profile_cols:
                    conn.execute(sa.text("ALTER TABLE tester_profiles ADD COLUMN state VARCHAR(100)"))

        # Ensure persistent feedback_videos table exists for screen recording playback
        FeedbackVideo.__table__.create(bind=engine, checkfirst=True)
    except Exception as exc:
        logger.warning("Could not synchronize startup logo schema columns: %s", exc)


def load_packaged_startup_logo(slug: Optional[str]) -> Optional[Tuple[bytes, str]]:
    """Return packaged raster brand logo image bytes + MIME type for a startup slug if available."""
    if not slug:
        return None
    clean_slug = re.sub(r"[^a-z0-9\-_]", "", slug.strip().lower())
    if not clean_slug:
        return None
    jpg_path = STARTUP_LOGO_ASSETS_DIR / f"{clean_slug}.jpg"
    if jpg_path.is_file():
        return jpg_path.read_bytes(), "image/jpeg"
    png_path = STARTUP_LOGO_ASSETS_DIR / f"{clean_slug}.png"
    if png_path.is_file():
        return png_path.read_bytes(), "image/png"
    return None


def backfill_missing_startup_logos(db: Session) -> int:
    """
    Ensure every existing startup without a usable stored logo gets its packaged
    raster brand logo image (or vector SVG fallback) stored in PostgreSQL and served
    via /api/startups/{id}/logo. Upgrades previously auto-generated SVG icons to
    packaged raster brand images without overwriting founder-uploaded custom logos.
    """
    startups = db.scalars(select_all_startups_stmt()).all()
    updated = 0
    for st in startups:
        packaged = load_packaged_startup_logo(st.slug)

        # Upgrade auto-generated SVG fallback icons to packaged raster brand images if present
        if packaged and (
            st.logo_data is None
            or st.logo_content_type == "image/svg+xml"
            or is_placeholder_or_missing_logo(st.logo_url)
        ):
            img_bytes, mime_type = packaged
            st.logo_data = img_bytes
            st.logo_content_type = mime_type
            st.logo_url = f"/api/startups/{st.id}/logo?v=2"
            updated += 1
            continue

        if st.logo_data:
            if not st.logo_url or not st.logo_url.startswith(f"/api/startups/{st.id}/logo"):
                st.logo_url = f"/api/startups/{st.id}/logo?v=2"
                updated += 1
            continue

        if is_placeholder_or_missing_logo(st.logo_url):
            st.logo_data = generate_startup_emblem_svg(st.name, st.industry)
            st.logo_content_type = "image/svg+xml"
            st.logo_url = f"/api/startups/{st.id}/logo?v=2"
            updated += 1

    if updated > 0:
        db.commit()
        logger.info("Backfilled stored brand logo images for %d startups.", updated)
    return updated


def select_all_startups_stmt():
    return sa.select(Startup)

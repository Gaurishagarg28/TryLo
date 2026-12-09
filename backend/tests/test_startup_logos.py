"""Tests for Startup Logo PostgreSQL Storage, Public Serving, Map Discovery, and Backfill."""

import uuid
from app.core.security import hash_password, create_access_token
from app.models.user import User
from app.models.startup import Startup
from app.services.startup_logo_service import backfill_missing_startup_logos

# Minimal valid 1x1 transparent PNG bytes
TINY_PNG = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\rIDATx\x9cc`\x00\x00\x00"
    b"\x02\x00\x01H\xaf\xa4q\x00\x00\x00\x00IEND\xaeB`\x82"
)


def _create_founder_and_auth_cookies(db_session):
    user = User(
        id=uuid.uuid4(),
        email="founder.logo@trylo.io",
        password_hash=hash_password("StrongPass!123"),
        full_name="Logo Founder",
        role="founder",
        is_active=True,
    )
    db_session.add(user)
    db_session.commit()
    token = create_access_token(user_id=user.id, role="founder")
    csrf = "test-csrf-token"
    return user, {"trylo_access_token": token, "trylo_csrf_token": csrf}, {"X-CSRF-Token": csrf}


def test_upload_serve_map_and_delete_startup_logo(test_client, db_session):
    user, cookies, headers = _create_founder_and_auth_cookies(db_session)
    startup = Startup(
        owner_id=user.id,
        name="PackOx",
        slug="packox",
        industry="Sustainability",
        state="Punjab",
        city="Amritsar",
        country="India",
    )
    db_session.add(startup)
    db_session.commit()
    db_session.refresh(startup)

    # 1. Upload PNG logo
    test_client.cookies.update(cookies)
    res = test_client.post(
        f"/api/startups/{startup.id}/logo",
        files={"file": ("packox-logo.png", TINY_PNG, "image/png")},
        headers=headers,
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["logo_url"].startswith(f"/api/startups/{startup.id}/logo")

    # 2. Public map discovery endpoint reflects stored logo_url when filtering by state
    pub_res = test_client.get("/api/public/startups?state=Punjab")
    assert pub_res.status_code == 200
    items = pub_res.json()["items"]
    assert len(items) == 1
    assert items[0]["name"] == "PackOx"
    assert items[0]["logo_url"] == body["logo_url"]

    # 3. Serve binary logo publicly without auth
    test_client.cookies.clear()
    img_res = test_client.get(f"/api/startups/{startup.id}/logo")
    assert img_res.status_code == 200
    assert img_res.headers["content-type"] == "image/png"
    assert img_res.content == TINY_PNG

    # 4. Delete logo
    test_client.cookies.update(cookies)
    del_res = test_client.delete(f"/api/startups/{startup.id}/logo", headers=headers)
    assert del_res.status_code == 200
    assert del_res.json()["logo_url"] is None

    gone_res = test_client.get(f"/api/startups/{startup.id}/logo")
    assert gone_res.status_code == 404


def test_backfill_missing_and_broken_logos(test_client, db_session):
    user, _, _ = _create_founder_and_auth_cookies(db_session)
    st_missing = Startup(
        owner_id=user.id,
        name="HyperFlow AI",
        slug="hyperflow-ai",
        industry="AI",
        state="Karnataka",
    )
    st_broken = Startup(
        owner_id=user.id,
        name="FemmeCare Health",
        slug="femmecare-health",
        industry="HealthTech",
        state="Punjab",
        logo_url="https://femmecare.health/logo.png",
    )
    st_custom = Startup(
        owner_id=user.id,
        name="NutriBox",
        slug="nutribox",
        industry="Food & Beverage",
        state="Tamil Nadu",
        logo_url="/images/product-nutribox.jpg",
    )
    db_session.add_all([st_missing, st_broken, st_custom])
    db_session.commit()

    count = backfill_missing_startup_logos(db_session)
    assert count == 2

    db_session.refresh(st_missing)
    db_session.refresh(st_broken)
    db_session.refresh(st_custom)

    assert st_missing.logo_content_type == "image/svg+xml"
    assert st_missing.logo_url.startswith(f"/api/startups/{st_missing.id}/logo")
    assert st_broken.logo_content_type == "image/jpeg"
    assert st_broken.logo_url.startswith(f"/api/startups/{st_broken.id}/logo")
    assert st_custom.logo_url == "/images/product-nutribox.jpg"

    img_res = test_client.get(f"/api/startups/{st_broken.id}/logo")
    assert img_res.status_code == 200
    assert img_res.headers["content-type"] == "image/jpeg"
    assert img_res.content.startswith(b"\xff\xd8\xff")

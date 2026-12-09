"""TryLo FastAPI Application Entry Point."""

import asyncio
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.services.ai_background_worker import (
    recover_interrupted_jobs,
    signal_worker_shutdown,
)
from app.api.health import router as health_router
from app.api.auth import router as auth_router
from app.api.profiles import router as profiles_router
from app.api.startups import router as startups_router, public_startups_router
from app.api.campaigns import router as campaigns_router
from app.api.applications import router as applications_router
from app.api.tasks import router as tasks_router
from app.api.feedback import router as feedback_router
from app.api.startup_verification import router as startup_verification_router
from app.api.tester_verification import router as tester_verification_router
from app.api.payouts import router as payouts_router
from app.api.free_payments import router as free_payments_router
from app.api.shadow_twin import router as shadow_twin_router
from app.api.release_gate import router as release_gate_router
from app.api.widget import router as widget_router
from app.api.suggestions import router as suggestions_router
from app.db.base import Base
from app.db.session import get_engine, get_session_factory
from app.services.startup_logo_service import (
    backfill_missing_startup_logos,
    ensure_startup_logo_schema,
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger("trylo.api")


async def _background_ai_recovery_loop():
    """Lightweight periodic loop to sweep and recover any orphaned or due background jobs."""
    while True:
        try:
            await asyncio.sleep(30.0)
            recover_interrupted_jobs()
        except asyncio.CancelledError:
            break
        except Exception as exc:
            logger.warning("Error in background AI recovery sweep loop: %s", exc)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan context manager for startup and shutdown events."""
    logger.info("Starting TryLo API service [%s]...", settings.APP_ENV)
    if settings.is_database_configured:
        logger.info("Database URL is configured in environment.")
    else:
        logger.warning(
            "DATABASE_URL is not yet configured. Database health checks will return 503 until configured."
        )

    # Synchronize startup logo storage & founder state columns and backfill missing logos
    try:
        ensure_startup_logo_schema(get_engine())
        if settings.APP_ENV != "test":
            with get_session_factory()() as db:
                backfill_missing_startup_logos(db)
    except Exception as exc:
        logger.warning("Startup logo schema/backfill step skipped: %s", exc)

    # Startup recovery of any pending, retrying, or crashed AI jobs
    try:
        recovered = recover_interrupted_jobs()
        logger.info("AI Background Worker initialized: %d jobs recovered/dispatched on startup.", recovered)
    except Exception as exc:
        logger.warning("Could not execute AI job startup recovery: %s", exc)

    recovery_task = asyncio.create_task(_background_ai_recovery_loop())

    yield

    logger.info("Shutting down TryLo API service...")
    recovery_task.cancel()
    signal_worker_shutdown()


app = FastAPI(
    title=settings.APP_NAME,
    description="Beta testing marketplace connecting startups and testers.",
    version="0.1.0",
    lifespan=lifespan,
)

# Configure CORS for frontend development
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

# Register API Routers
app.include_router(health_router)
app.include_router(auth_router)
app.include_router(profiles_router)
app.include_router(startups_router)
app.include_router(public_startups_router)
app.include_router(campaigns_router)
app.include_router(applications_router)
app.include_router(tasks_router)
app.include_router(feedback_router)
app.include_router(startup_verification_router)
app.include_router(tester_verification_router)
app.include_router(payouts_router)
app.include_router(free_payments_router)
app.include_router(shadow_twin_router)
app.include_router(release_gate_router)
app.include_router(widget_router)
app.include_router(suggestions_router)


@app.get("/")
def root():
    """Root endpoint providing quick navigation links."""
    return {
        "app": settings.APP_NAME,
        "version": "0.1.0",
        "status": "running",
        "documentation": "/docs",
        "health_check": "/api/health",
        "db_health_check": "/api/health/db",
    }

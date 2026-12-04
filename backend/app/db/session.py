"""Database Session and Connection Management for TryLo."""

import time
import logging
from typing import Generator, Optional, Dict, Any
from sqlalchemy import create_engine, text, Engine
from sqlalchemy.orm import sessionmaker, Session
from sqlalchemy.exc import SQLAlchemyError

from app.core.config import settings, CANONICAL_DB_FILE

logger = logging.getLogger("trylo.db")

_engine: Optional[Engine] = None
_SessionFactory: Optional[sessionmaker[Session]] = None


def _build_sqlite_engine(sqlite_uri: str) -> Engine:
    """Create a SQLite engine with foreign keys and WAL concurrency pragmas enabled."""
    from sqlalchemy import event

    engine = create_engine(
        sqlite_uri,
        pool_pre_ping=True,
        connect_args={"check_same_thread": False, "timeout": 10.0},
    )

    @event.listens_for(engine, "connect")
    def set_sqlite_pragma(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA synchronous=NORMAL")
        cursor.execute("PRAGMA busy_timeout=5000")
        cursor.close()

    return engine


def get_engine() -> Optional[Engine]:
    """
    Get or initialize the SQLAlchemy engine.
    Lazy initialization ensures the app can start even if DATABASE_URL is not yet configured.
    In development, falls back gracefully to local SQLite if remote PostgreSQL is unreachable.
    """
    global _engine, _SessionFactory
    if _engine is not None:
        return _engine

    if not settings.is_database_configured:
        return None

    from app.db.base import Base
    import app.models  # noqa: F401

    try:
        db_uri = settings.SQLALCHEMY_DATABASE_URI
        if db_uri.startswith("sqlite"):
            _engine = _build_sqlite_engine(db_uri)
        else:
            pg_engine = create_engine(
                db_uri,
                pool_pre_ping=True,
                pool_size=5,
                max_overflow=10,
                pool_timeout=10,
                connect_args={"connect_timeout": settings.DB_TIMEOUT_SECONDS},
            )
            try:
                Base.metadata.create_all(bind=pg_engine)
                _engine = pg_engine
            except Exception as pg_exc:
                pg_engine.dispose()
                if settings.APP_ENV != "production":
                    fallback_uri = f"sqlite:///{CANONICAL_DB_FILE.as_posix()}"
                    logger.warning(
                        "Remote database unavailable (%s); falling back to local SQLite at %s.",
                        type(pg_exc).__name__,
                        CANONICAL_DB_FILE,
                    )
                    _engine = _build_sqlite_engine(fallback_uri)
                else:
                    raise

        Base.metadata.create_all(bind=_engine)

        _SessionFactory = sessionmaker(autocommit=False, autoflush=False, bind=_engine)
        logger.info("SQLAlchemy engine initialized successfully.")
        return _engine
    except Exception as exc:
        logger.error("Failed to initialize database engine: %s", str(exc).split("://")[0])
        return None


def get_session_factory() -> Optional[sessionmaker[Session]]:
    """Return the configured session factory."""
    global _SessionFactory
    if _SessionFactory is None:
        get_engine()
    return _SessionFactory


def get_db() -> Generator[Session, None, None]:
    """
    FastAPI dependency that provides a transactional database session per request.
    Ensures session cleanup on route completion.
    """
    session_factory = get_session_factory()
    if session_factory is None:
        raise RuntimeError(
            "Database is not configured. Please set a valid DATABASE_URL in the backend environment."
        )

    db: Session = session_factory()
    try:
        yield db
    finally:
        db.close()


def check_db_connection() -> Dict[str, Any]:
    """
    Executes a lightweight query ('SELECT 1') to verify database connectivity.
    Returns latency and status, or raises an error with sanitized message (no credentials/stack trace).
    """
    if not settings.is_database_configured:
        return {
            "connected": False,
            "error": "DATABASE_URL is not configured. Please add your Supabase connection string to backend/.env",
            "latency_ms": None,
        }

    engine = get_engine()
    if engine is None:
        return {
            "connected": False,
            "error": "Failed to create database engine. Please check DATABASE_URL format in backend/.env",
            "latency_ms": None,
        }

    start_time = time.perf_counter()
    try:
        with engine.connect() as connection:
            result = connection.execute(text("SELECT 1")).scalar()
            latency = (time.perf_counter() - start_time) * 1000.0

            if result == 1:
                return {
                    "connected": True,
                    "error": None,
                    "latency_ms": round(latency, 2),
                }
            else:
                return {
                    "connected": False,
                    "error": "Unexpected database response from health query.",
                    "latency_ms": round(latency, 2),
                }
    except SQLAlchemyError as exc:
        # Sanitize exception message: never leak host, credentials, or full connection string
        logger.warning("Database connection health check failed: %s", type(exc).__name__)
        err_type = type(exc).__name__
        return {
            "connected": False,
            "error": f"Database unreachable or connection refused ({err_type}). Verify Supabase host, port, credentials, and SSL settings.",
            "latency_ms": None,
        }
    except Exception as exc:
        logger.warning("Unexpected error during database health check: %s", type(exc).__name__)
        return {
            "connected": False,
            "error": f"Connection check failed ({type(exc).__name__}).",
            "latency_ms": None,
        }

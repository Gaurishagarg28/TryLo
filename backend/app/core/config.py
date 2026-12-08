"""TryLo Core Configuration Module."""

import os
from pathlib import Path
from typing import List, Union, Optional
from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
CANONICAL_DB_FILE = (BACKEND_DIR / "trylo.db").resolve()


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(str(BACKEND_DIR / ".env"), ".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "TryLo API"
    APP_ENV: str = "development"
    HOST: str = "127.0.0.1"
    PORT: int = 8000

    # CORS Configuration
    CORS_ORIGINS: Union[List[str], str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
    ]

    # Database Configuration - Defaults to canonical absolute SQLite path
    DATABASE_URL: str = f"sqlite:///{CANONICAL_DB_FILE.as_posix()}"
    DB_TIMEOUT_SECONDS: int = 5

    # JWT Authentication Configuration
    JWT_SECRET_KEY: str = "trylo-dev-secret-key-change-in-production-min-32-bytes"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    # Cookie & CSRF Configuration
    COOKIE_NAME: str = "trylo_access_token"
    CSRF_COOKIE_NAME: str = "trylo_csrf_token"
    CSRF_HEADER_NAME: str = "X-CSRF-Token"
    COOKIE_SECURE: Optional[bool] = None  # None -> auto-set to True if APP_ENV == "production"
    COOKIE_SAMESITE: str = "lax"
    COOKIE_DOMAIN: Optional[str] = None

    # Rate Limiting for Login Attempts (in-memory, per IP/email)
    LOGIN_RATE_LIMIT_MAX_ATTEMPTS: int = 5
    LOGIN_RATE_LIMIT_WINDOW_SECONDS: int = 300

    # Anti-Shell Company Verification Gating
    REQUIRE_STARTUP_VERIFICATION_TO_PUBLISH: bool = False

    # Google Gemini AI Integration (Free tier available via Google AI Studio)
    GEMINI_API_KEY: Optional[str] = None
    GEMINI_MODEL: str = "gemini-1.5-flash"

    @field_validator("COOKIE_SAMESITE", mode="before")
    @classmethod
    def normalize_cookie_samesite(cls, value: Optional[str]) -> str:
        val = (value or "lax").strip().lower()
        return val if val in ("lax", "strict", "none") else "lax"

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: Union[List[str], str]) -> List[str]:
        if isinstance(value, str):
            # Support comma-separated strings as well as JSON string arrays
            stripped = value.strip()
            if stripped.startswith("[") and stripped.endswith("]"):
                import json
                try:
                    parsed = json.loads(stripped)
                    return [str(origin).strip().rstrip("/") for origin in parsed if str(origin).strip()]
                except Exception:
                    pass
            return [origin.strip().rstrip("/") for origin in stripped.split(",") if origin.strip()]
        return [str(origin).strip().rstrip("/") for origin in value if str(origin).strip()]

    @model_validator(mode="after")
    def validate_production_security(self) -> "Settings":
        """Fail safely if required production security settings are weak or default."""
        if self.APP_ENV == "production":
            insecure_defaults = [
                "trylo-dev-secret-key-change-in-production-min-32-bytes",
                "secret",
                "changeme",
                "password",
            ]
            if not self.JWT_SECRET_KEY or self.JWT_SECRET_KEY in insecure_defaults or len(self.JWT_SECRET_KEY) < 32:
                raise ValueError(
                    "CRITICAL: JWT_SECRET_KEY must be configured with at least 32 cryptographically secure random bytes in production!"
                )
        return self

    @property
    def is_cookie_secure(self) -> bool:
        """Determines if the cookie should have the 'Secure' flag (HTTPS-only)."""
        if self.COOKIE_SECURE is not None:
            return self.COOKIE_SECURE
        return self.APP_ENV == "production"

    @property
    def is_database_configured(self) -> bool:
        """Check whether a realistic database URL has been provided."""
        if not self.DATABASE_URL:
            return False
        # Guard against placeholder values from .env.example
        placeholders = ["[YOUR-PASSWORD]", "[PROJECT-REF]", "YOUR-PASSWORD", "PROJECT-REF"]
        for ph in placeholders:
            if ph in self.DATABASE_URL:
                return False
        return True

    @property
    def SQLALCHEMY_DATABASE_URI(self) -> str:
        """
        Return SQLAlchemy-compatible database URI using psycopg 3 driver.
        Supabase provides URLs starting with 'postgresql://' or 'postgres://'.
        We normalize them to 'postgresql+psycopg://'.
        """
        url = self.DATABASE_URL.strip()
        if not url:
            return ""

        if url.startswith("postgres://"):
            return "postgresql+psycopg://" + url[len("postgres://"):]
        if url.startswith("postgresql://"):
            return "postgresql+psycopg://" + url[len("postgresql://"):]
        return url


settings = Settings()

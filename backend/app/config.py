"""Application configuration loaded from environment variables."""
from functools import lru_cache
import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


class Settings:
    """Central settings object. Never hardcodes secrets or DB credentials."""

    def __init__(self) -> None:
        self.mongodb_uri: str = os.getenv("MONGODB_URI", "").strip()
        self.database_name: str = os.getenv("DATABASE_NAME", "leaveflow").strip() or "leaveflow"
        self.jwt_secret: str = os.getenv("JWT_SECRET", "").strip()
        self.jwt_algorithm: str = os.getenv("JWT_ALGORITHM", "HS256").strip() or "HS256"
        self.access_token_expire_minutes: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60"))
        self.frontend_url: str = os.getenv("FRONTEND_URL", "http://localhost:5173").strip()
        self.environment: str = os.getenv("ENVIRONMENT", "development").strip().lower()

    @property
    def is_production(self) -> bool:
        return self.environment == "production"

    @property
    def cors_origins(self) -> list[str]:
        origins = {o.strip().rstrip("/") for o in self.frontend_url.split(",") if o.strip()}
        if not self.is_production:
            origins.update({"http://localhost:5173", "http://127.0.0.1:5173"})
        return sorted(origins)

    def validate_runtime(self) -> None:
        missing = []
        if not self.mongodb_uri:
            missing.append("MONGODB_URI")
        if not self.jwt_secret:
            missing.append("JWT_SECRET")
        if missing:
            raise RuntimeError(
                f"Missing required environment variable(s): {', '.join(missing)}. "
                "Please copy backend/.env.example to backend/.env and configure them."
            )


@lru_cache
def get_settings() -> Settings:
    return Settings()

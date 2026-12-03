from functools import lru_cache
from pathlib import Path
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
PLACEHOLDER_SECRETS = {
    "",
    "change-me",
    "changeme",
    "secret",
    "change-me-dev-secret-at-least-32-chars",
}


class Settings(BaseSettings):
    """Application settings loaded from environment variables and backend/.env."""

    model_config = SettingsConfigDict(
        env_file=str(BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_VERSION: str = "0.1.0"
    ENV: str = "development"
    DATABASE_URL: str = "sqlite:///./bioassist_local.db"
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash"
    RETRIEVAL_MIN_SCORE: float = Field(default=0.25, ge=0.0, le=1.0)
    JWT_SECRET: str = "change-me-dev-secret-at-least-32-chars"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = Field(default=60, ge=1)
    FRONTEND_ORIGINS: str = "http://localhost:5173"
    STORAGE_BACKEND: str = "local"
    UPLOAD_DIR: str = "uploads"
    CHROMA_DIR: str = "chroma_data"
    DEBUG_TIMING: bool = False

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.FRONTEND_ORIGINS.split(",") if origin.strip()]

    @property
    def sqlalchemy_database_url(self) -> str:
        url = self.DATABASE_URL.strip()
        if url.startswith("postgres://"):
            return "postgresql+psycopg://" + url[len("postgres://"):]
        if url.startswith("postgresql://"):
            return "postgresql+psycopg://" + url[len("postgresql://"):]
        return url

    def validate_production_security(self) -> None:
        """Refuse startup in production if JWT_SECRET is missing or left as a placeholder."""
        if self.ENV.strip().lower() == "production":
            secret = self.JWT_SECRET.strip()
            if secret.lower() in PLACEHOLDER_SECRETS or len(secret) < 32:
                raise RuntimeError(
                    "Refusing to start in production with placeholder or weak JWT_SECRET."
                )


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()

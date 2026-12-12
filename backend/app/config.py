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
    GEMINI_MODEL: str = "gemini-3.5-flash-lite"
    RETRIEVAL_MIN_SCORE: float = Field(default=0.40, ge=0.0, le=1.0)
    RAG_TOP_K: int = Field(default=8, ge=1, le=20)
    RAG_CONTEXT_MAX_CHARS: int = Field(default=12000, ge=1000)
    JWT_SECRET: str = "change-me-dev-secret-at-least-32-chars"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = Field(default=60, ge=1)
    FRONTEND_ORIGINS: str = "http://localhost:5173"
    STORAGE_BACKEND: str = "local"
    UPLOAD_DIR: str = "uploads"
    SUPABASE_URL: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""
    SUPABASE_VIDEO_BUCKET: str = "product-videos"
    VIDEO_SIGNED_URL_EXPIRES_SECONDS: int = Field(default=3600, ge=60)
    MAX_VIDEO_UPLOAD_MB: int = Field(default=100, ge=1, le=500)
    DEBUG_TIMING: bool = False
    RETRIEVER_BACKEND: str = "real"
    OCR_BACKEND: str = "real"
    EMBEDDING_MODEL: str = "all-MiniLM-L6-v2"
    CHUNK_SIZE: int = Field(default=800, ge=1)
    CHUNK_OVERLAP: int = Field(default=100, ge=0)
    INGEST_MAX_PAGES: int = Field(default=400, ge=1)
    INGEST_OCR_SCANNED_PAGES: bool = False
    OCR_DISABLE_MODEL_SOURCE_CHECK: bool = True
    HF_HOME: str = ""
    PADDLE_PDX_CACHE_HOME: str = ""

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
        """Refuse startup in production if JWT_SECRET, FRONTEND_ORIGINS, or DATABASE_URL is unsafe."""
        if self.ENV.strip().lower() != "production":
            return

        secret = self.JWT_SECRET.strip()
        if secret.lower() in PLACEHOLDER_SECRETS or len(secret) < 32:
            raise RuntimeError(
                "Refusing to start in production with placeholder or weak JWT_SECRET (<32 chars)."
            )

        origins = self.cors_origins
        if not origins:
            raise RuntimeError(
                "Refusing to start in production without explicit FRONTEND_ORIGINS."
            )
        for origin in origins:
            lowered = origin.lower()
            if "*" in origin or "localhost" in lowered or "127.0.0.1" in lowered:
                raise RuntimeError(
                    "Refusing to start in production when FRONTEND_ORIGINS contains '*' or localhost."
                )

        db_url = self.DATABASE_URL.strip()
        lowered_db = db_url.lower()
        if (
            not db_url
            or lowered_db.startswith("sqlite")
            or "your-password" in lowered_db
            or "your-project" in lowered_db
        ):
            raise RuntimeError(
                "Refusing to start in production without a valid non-SQLite DATABASE_URL."
            )


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()

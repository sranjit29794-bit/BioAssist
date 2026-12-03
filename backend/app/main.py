from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import check_db_connection
from app.routers import admin_users, auth


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings.validate_production_security()
    yield


def create_app() -> FastAPI:
    """Construct and configure the BioAssist FastAPI application."""
    settings.validate_production_security()
    application = FastAPI(
        title="BioAssist AI API",
        version=settings.APP_VERSION,
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @application.get("/api/health", tags=["health"])
    def health() -> dict[str, str]:
        connected = check_db_connection()
        return {
            "status": "ok" if connected else "degraded",
            "database": "connected" if connected else "unreachable",
            "version": settings.APP_VERSION,
        }

    application.include_router(auth.router, prefix="/api")
    application.include_router(admin_users.router, prefix="/api")
    return application


app = create_app()

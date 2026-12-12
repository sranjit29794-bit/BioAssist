from contextlib import asynccontextmanager
import threading
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.ai.ocr_engine.engine import preload_ocr
from app.ai.rag import preload_embedder
from app.config import settings
from app.database import check_db_connection
from app.services import knowledge_service
from app.timing import RequestTimingMiddleware
from app.routers import (
    admin_analytics,
    admin_knowledge,
    admin_tickets,
    admin_users,
    auth,
    chat,
    dashboard,
    documents,
    files,
    onboarding,
    products,
    tickets,
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings.validate_production_security()
    knowledge_service.ensure_upload_dir()
    knowledge_service.ensure_model_cache_dirs()
    knowledge_service.mark_interrupted_jobs_failed()
    knowledge_service.verify_indexed_manuals_integrity()
    if settings.RETRIEVER_BACKEND.strip().lower() == "real":
        threading.Thread(target=preload_embedder, name="rag-embedder-preload", daemon=True).start()
    if settings.OCR_BACKEND.strip().lower() == "real":
        threading.Thread(target=preload_ocr, name="ocr-engine-preload", daemon=True).start()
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
        max_age=600,
    )
    if settings.DEBUG_TIMING:
        application.add_middleware(RequestTimingMiddleware)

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
    application.include_router(products.router, prefix="/api")
    application.include_router(onboarding.router, prefix="/api")
    application.include_router(tickets.router, prefix="/api")
    application.include_router(admin_tickets.router, prefix="/api")
    application.include_router(dashboard.router, prefix="/api")
    application.include_router(admin_analytics.router, prefix="/api")
    application.include_router(files.router, prefix="/api")
    application.include_router(chat.router, prefix="/api")
    application.include_router(admin_knowledge.router, prefix="/api")
    application.include_router(documents.router, prefix="/api")
    return application


app = create_app()

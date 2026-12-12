from collections.abc import Generator
from pathlib import Path
import sys

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from fastapi.testclient import TestClient  # noqa: E402
import pytest  # noqa: E402
from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import Session, sessionmaker  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from app.config import get_settings  # noqa: E402
from app.database import Base, get_db, use_rag_db  # noqa: E402
from app.main import app  # noqa: E402
from scripts.seed import seed_database  # noqa: E402


@pytest.fixture(autouse=True)
def _force_stub_backends(monkeypatch: pytest.MonkeyPatch) -> None:
    """Keep tests deterministic and offline via stub backends unless explicitly overridden."""
    s = get_settings()
    monkeypatch.setattr(s, "RETRIEVER_BACKEND", "stub")
    monkeypatch.setattr(s, "OCR_BACKEND", "stub")
    monkeypatch.setattr(s, "RETRIEVAL_MIN_SCORE", 0.25)


@pytest.fixture()
def db_session() -> Generator[Session, None, None]:
    """Provide an isolated in-memory SQLite database per test, never touching real data."""
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine, class_=Session)
    session = TestingSession()
    seed_database(session)
    try:
        with use_rag_db(session):
            yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


@pytest.fixture()
def client(db_session: Session, monkeypatch: pytest.MonkeyPatch) -> Generator[TestClient, None, None]:
    """FastAPI TestClient wired to the isolated test DB session."""
    def override_get_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    monkeypatch.setattr("app.main.check_db_connection", lambda: True)
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()

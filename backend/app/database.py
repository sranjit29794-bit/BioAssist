from collections.abc import Generator
from contextlib import contextmanager
from contextvars import ContextVar
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import settings


class Base(DeclarativeBase):
    """Shared SQLAlchemy declarative base for all BioAssist models."""


def create_engine_from_url(url: str) -> Engine:
    """Create a SQLAlchemy 2.x engine configured for PostgreSQL or SQLite."""
    kwargs: dict = {"pool_pre_ping": True}
    if url.startswith("sqlite"):
        kwargs["connect_args"] = {"check_same_thread": False}
    return create_engine(url, **kwargs)


engine = create_engine_from_url(settings.sqlalchemy_database_url)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, class_=Session)

_rag_session_override: ContextVar[Session | None] = ContextVar("rag_session_override", default=None)


@contextmanager
def use_rag_db(db: Session) -> Generator[None, None, None]:
    """Bind an active SQLAlchemy Session for downstream vector operations (preserves fixed seam signatures)."""
    token = _rag_session_override.set(db)
    try:
        yield
    finally:
        _rag_session_override.reset(token)


@contextmanager
def open_rag_db() -> Generator[Session, None, None]:
    """Yield the context-bound SQLAlchemy Session if active (e.g., request or test DB), else open SessionLocal."""
    bound = _rag_session_override.get()
    if bound is not None:
        yield bound
        return
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()


def get_db() -> Generator[Session, None, None]:
    """Yield a scoped database session and ensure closure after request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def check_db_connection(db_engine: Engine | None = None) -> bool:
    """Return True if database accepts a lightweight SELECT 1 query, False otherwise."""
    target = db_engine or engine
    try:
        with target.connect() as conn:
            conn.execute(text("SELECT 1"))
        return True
    except Exception:
        return False

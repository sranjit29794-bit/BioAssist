from contextvars import ContextVar
import logging
import time

from fastapi import Request
from sqlalchemy import event
from sqlalchemy.engine import Engine
from starlette.middleware.base import BaseHTTPMiddleware

logger = logging.getLogger("bioassist.timing")

_query_count: ContextVar[list[int] | None] = ContextVar("_query_count", default=None)
_hook_installed = False


def install_query_counter() -> None:
    """Register a SQLAlchemy Engine before_cursor_execute hook once per process."""
    global _hook_installed
    if _hook_installed:
        return

    @event.listens_for(Engine, "before_cursor_execute")
    def _count_queries(*_args, **_kwargs) -> None:
        counter = _query_count.get()
        if counter is not None:
            counter[0] += 1

    _hook_installed = True


class RequestTimingMiddleware(BaseHTTPMiddleware):
    """Log method, path, total duration (ms), and SQL query count per HTTP request."""

    async def dispatch(self, request: Request, call_next):
        install_query_counter()
        counter = [0]
        token = _query_count.set(counter)
        start = time.perf_counter()
        try:
            response = await call_next(request)
        finally:
            elapsed_ms = (time.perf_counter() - start) * 1000.0
            queries = counter[0]
            _query_count.reset(token)

        print(
            f"[TIMING] {request.method} {request.url.path} "
            f"status={response.status_code} total_ms={elapsed_ms:.1f} db_queries={queries}",
            flush=True,
        )
        response.headers["X-Response-Time-Ms"] = f"{elapsed_ms:.1f}"
        response.headers["X-DB-Queries"] = str(queries)
        return response

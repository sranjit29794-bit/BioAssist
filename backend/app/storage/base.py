from abc import ABC, abstractmethod
from dataclasses import dataclass
from pathlib import Path
import re
import secrets

from fastapi import HTTPException, UploadFile, status

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB
ALLOWED_EXTENSIONS = {".pdf", ".jpg", ".jpeg", ".png"}
_SAFE_CHAR_RE = re.compile(r"[^A-Za-z0-9._-]+")


@dataclass(frozen=True)
class SavedFile:
    """Metadata returned after persisting an uploaded file."""

    name: str
    stored_name: str
    size_kb: int
    content_type: str
    relative_path: str


def sanitize_filename(original_name: str | None) -> tuple[str, str]:
    """Validate extension and return (display_name, safe_stored_name) without path traversal."""
    raw = Path(original_name or "attachment").name
    if not raw or raw in {".", ".."}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid filename.",
        )

    suffix = Path(raw).suffix.lower()
    if suffix not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported file type '{suffix or 'unknown'}'. Allowed: .pdf, .jpg, .jpeg, .png.",
        )

    stem = Path(raw).stem
    safe_stem = _SAFE_CHAR_RE.sub("_", stem).strip("._-") or "file"
    safe_stem = safe_stem[:80]
    display_name = f"{safe_stem}{suffix}"
    stored_name = f"{secrets.token_hex(6)}_{display_name}"
    return display_name, stored_name


async def read_validated_upload(upload: UploadFile) -> tuple[str, str, bytes]:
    """Read an uploaded file enforcing extension allow-list and 10 MB size ceiling."""
    display_name, stored_name = sanitize_filename(upload.filename)
    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = await upload.read(1024 * 1024)
        if not chunk:
            break
        total += len(chunk)
        if total > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail="File exceeds 10 MB limit.",
            )
        chunks.append(chunk)
    return display_name, stored_name, b"".join(chunks)


class StorageBackend(ABC):
    """Abstract storage interface for uploaded distributor and admin files."""

    @abstractmethod
    async def save_upload(self, kind: str, entity_id: str, upload: UploadFile) -> SavedFile:
        """Validate and persist an uploaded file."""

    @abstractmethod
    def resolve_local_path(self, kind: str, entity_id: str, stored_name: str) -> Path:
        """Resolve a stored file path for local streaming."""

    @abstractmethod
    def delete_file(self, kind: str, entity_id: str, stored_name: str) -> None:
        """Delete a stored file if it exists."""

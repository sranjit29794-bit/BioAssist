from abc import ABC, abstractmethod
from dataclasses import dataclass
from pathlib import Path
import re
import secrets

from fastapi import HTTPException, UploadFile, status

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB
ALLOWED_EXTENSIONS = {".pdf", ".jpg", ".jpeg", ".png"}
PDF_ONLY_EXTENSIONS = {".pdf"}
VIDEO_EXTENSIONS = {".mp4", ".webm", ".mov", ".m4v"}
VIDEO_MIME_TYPES = {
    ".mp4": "video/mp4",
    ".m4v": "video/mp4",
    ".webm": "video/webm",
    ".mov": "video/quicktime",
}
_SAFE_CHAR_RE = re.compile(r"[^A-Za-z0-9._-]+")

MAGIC_SIGNATURES: dict[str, tuple[bytes, ...]] = {
    ".pdf": (b"%PDF",),
    ".jpg": (b"\xff\xd8\xff",),
    ".jpeg": (b"\xff\xd8\xff",),
    ".png": (b"\x89PNG\r\n\x1a\n",),
}


@dataclass(frozen=True)
class SavedFile:
    """Metadata returned after persisting an uploaded file."""

    name: str
    stored_name: str
    size_kb: int
    content_type: str
    relative_path: str


def sanitize_filename(
    original_name: str | None,
    allowed_extensions: set[str] | frozenset[str] = ALLOWED_EXTENSIONS,
) -> tuple[str, str, str]:
    """Validate extension and return (display_name, stored_name, suffix) without traversal."""
    raw = Path(original_name or "attachment").name
    if not raw or raw in {".", ".."}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid filename.",
        )

    suffix = Path(raw).suffix.lower()
    if suffix not in allowed_extensions:
        allowed_str = ", ".join(sorted(allowed_extensions))
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported file type '{suffix or 'unknown'}'. Allowed: {allowed_str}.",
        )

    stem = Path(raw).stem
    safe_stem = _SAFE_CHAR_RE.sub("_", stem).strip("._-") or "file"
    safe_stem = safe_stem[:80]
    display_name = f"{safe_stem}{suffix}"
    stored_name = f"{secrets.token_hex(6)}_{display_name}"
    return display_name, stored_name, suffix


def validate_magic_bytes(data: bytes, suffix: str) -> None:
    """Verify leading file magic bytes match the declared extension."""
    prefixes = MAGIC_SIGNATURES.get(suffix)
    if not prefixes or not data:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Empty or unsupported file contents.",
        )
    if not any(data.startswith(sig) for sig in prefixes):
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"File contents do not match declared {suffix} format.",
        )


async def read_validated_upload(
    upload: UploadFile,
    allowed_extensions: set[str] | frozenset[str] = ALLOWED_EXTENSIONS,
) -> tuple[str, str, bytes]:
    """Stream an upload enforcing extension, 10 MB ceiling while reading, and magic bytes."""
    display_name, stored_name, suffix = sanitize_filename(
        upload.filename, allowed_extensions=allowed_extensions
    )
    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = await upload.read(512 * 1024)
        if not chunk:
            break
        total += len(chunk)
        if total > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail="File exceeds 10 MB limit.",
            )
        chunks.append(chunk)
    data = b"".join(chunks)
    validate_magic_bytes(data, suffix)
    return display_name, stored_name, data


def validate_video_magic_bytes(data: bytes, suffix: str) -> None:
    """Verify leading magic bytes for MP4/MOV/M4V (ISO BMFF ftyp) or WebM (EBML)."""
    if not data or len(data) < 12:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Empty or unsupported video contents.",
        )
    if suffix in {".mp4", ".m4v", ".mov"}:
        if data[4:8] != b"ftyp":
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail=f"File contents do not match declared {suffix} video container.",
            )
        return
    if suffix == ".webm":
        if not data.startswith(b"\x1a\x45\xdf\xa3"):
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail="File contents do not match declared .webm video container.",
            )
        return
    raise HTTPException(
        status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
        detail=f"Unsupported video extension '{suffix}'.",
    )


async def read_validated_video_upload(
    upload: UploadFile,
    *,
    max_bytes: int,
) -> tuple[str, str, str, bytes]:
    """Stream a video upload validating extension, MIME type, byte limit, and header magic bytes."""
    display_name, stored_name, suffix = sanitize_filename(
        upload.filename, allowed_extensions=VIDEO_EXTENSIONS
    )
    declared_mime = (upload.content_type or "").split(";", 1)[0].strip().lower()
    expected_mime = VIDEO_MIME_TYPES.get(suffix, "application/octet-stream")
    if declared_mime and declared_mime not in {
        "video/mp4",
        "video/webm",
        "video/quicktime",
        "video/x-m4v",
        "application/octet-stream",
    }:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported video MIME type '{declared_mime}'. Allowed: MP4, WebM, MOV.",
        )

    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = await upload.read(1024 * 1024)
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            max_mb = max(1, max_bytes // (1024 * 1024))
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"Video exceeds {max_mb} MB limit.",
            )
        chunks.append(chunk)
    data = b"".join(chunks)
    validate_video_magic_bytes(data, suffix)
    mime_type = declared_mime if declared_mime.startswith("video/") else expected_mime
    return display_name, stored_name, mime_type, data


class StorageBackend(ABC):
    """Abstract storage interface for uploaded distributor and admin files."""

    @abstractmethod
    async def save_upload(
        self,
        kind: str,
        entity_id: str,
        upload: UploadFile,
        allowed_extensions: set[str] | frozenset[str] = ALLOWED_EXTENSIONS,
    ) -> SavedFile:
        """Validate and persist an uploaded file."""

    @abstractmethod
    def resolve_local_path(self, kind: str, entity_id: str, stored_name: str) -> Path:
        """Resolve a stored file path for local streaming."""

    @abstractmethod
    def resolve_relative_path(self, relative_path: str) -> Path:
        """Resolve a stored file from a relative path within upload root."""

    @abstractmethod
    def delete_file(self, kind: str, entity_id: str, stored_name: str) -> None:
        """Delete a stored file if it exists."""

    @abstractmethod
    def delete_relative_path(self, relative_path: str) -> None:
        """Delete a stored file by relative path within upload root."""

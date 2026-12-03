from pathlib import Path
import re

from fastapi import HTTPException, UploadFile, status

from app.config import BACKEND_DIR
from app.storage.base import (
    ALLOWED_EXTENSIONS,
    SavedFile,
    StorageBackend,
    read_validated_upload,
)

_SAFE_SEGMENT_RE = re.compile(r"^[A-Za-z0-9._-]+$")


class LocalStorageBackend(StorageBackend):
    """Local filesystem storage rooted under backend/<UPLOAD_DIR>."""

    def __init__(self, upload_dir: str = "uploads") -> None:
        root = Path(upload_dir)
        self.base_dir = (root if root.is_absolute() else BACKEND_DIR / root).resolve()
        self.base_dir.mkdir(parents=True, exist_ok=True)

    def _safe_segment(self, value: str) -> str:
        if not value or value in {".", ".."} or not _SAFE_SEGMENT_RE.match(value):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")
        return value

    def _safe_segments(self, *parts: str) -> Path:
        segments: list[str] = []
        for raw in parts:
            for part in str(raw).strip("/").split("/"):
                segments.append(self._safe_segment(part))
        if not segments:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")
        target = self.base_dir.joinpath(*segments).resolve()
        if not target.is_relative_to(self.base_dir):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")
        return target

    async def save_upload(
        self,
        kind: str,
        entity_id: str,
        upload: UploadFile,
        allowed_extensions: set[str] | frozenset[str] = ALLOWED_EXTENSIONS,
    ) -> SavedFile:
        display_name, stored_name, data = await read_validated_upload(
            upload, allowed_extensions=allowed_extensions
        )
        target = self._safe_segments(kind, entity_id, stored_name)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        size_kb = max(1, (len(data) + 1023) // 1024) if data else 0
        rel = target.relative_to(self.base_dir).as_posix()
        return SavedFile(
            name=display_name,
            stored_name=stored_name,
            size_kb=size_kb,
            content_type=upload.content_type or "application/octet-stream",
            relative_path=rel,
        )

    def resolve_local_path(self, kind: str, entity_id: str, stored_name: str) -> Path:
        target = self._safe_segments(kind, entity_id, stored_name)
        if not target.is_file():
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")
        return target

    def resolve_relative_path(self, relative_path: str) -> Path:
        target = self._safe_segments(relative_path)
        if not target.is_file():
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")
        return target

    def delete_file(self, kind: str, entity_id: str, stored_name: str) -> None:
        target = self._safe_segments(kind, entity_id, stored_name)
        if target.is_file():
            target.unlink()

    def delete_relative_path(self, relative_path: str) -> None:
        target = self._safe_segments(relative_path)
        if target.is_file():
            target.unlink()

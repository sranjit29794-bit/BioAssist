from pathlib import Path
from fastapi import UploadFile

from app.storage.base import ALLOWED_EXTENSIONS, SavedFile, StorageBackend


class SupabaseStorageBackend(StorageBackend):
    """Stub placeholder for future Supabase Storage integration; not used in local mode."""

    async def save_upload(
        self,
        kind: str,
        entity_id: str,
        upload: UploadFile,
        allowed_extensions: set[str] | frozenset[str] = ALLOWED_EXTENSIONS,
    ) -> SavedFile:
        raise NotImplementedError("SupabaseStorageBackend is not configured; use STORAGE_BACKEND=local.")

    def resolve_local_path(self, kind: str, entity_id: str, stored_name: str) -> Path:
        raise NotImplementedError("SupabaseStorageBackend does not expose local filesystem paths.")

    def resolve_relative_path(self, relative_path: str) -> Path:
        raise NotImplementedError("SupabaseStorageBackend does not expose local filesystem paths.")

    def delete_file(self, kind: str, entity_id: str, stored_name: str) -> None:
        raise NotImplementedError("SupabaseStorageBackend is not configured; use STORAGE_BACKEND=local.")

    def delete_relative_path(self, relative_path: str) -> None:
        raise NotImplementedError("SupabaseStorageBackend is not configured; use STORAGE_BACKEND=local.")

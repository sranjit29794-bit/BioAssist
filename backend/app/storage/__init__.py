from app.storage.base import MAX_UPLOAD_BYTES, ALLOWED_EXTENSIONS, StorageBackend, SavedFile
from app.storage.local import LocalStorageBackend
from app.storage.supabase import SupabaseStorageBackend
from app.config import settings


def get_storage() -> StorageBackend:
    """Return the configured file storage backend."""
    backend_name = settings.STORAGE_BACKEND.strip().lower()
    if backend_name == "supabase":
        return SupabaseStorageBackend()
    return LocalStorageBackend(settings.UPLOAD_DIR)


__all__ = [
    "ALLOWED_EXTENSIONS",
    "MAX_UPLOAD_BYTES",
    "SavedFile",
    "StorageBackend",
    "LocalStorageBackend",
    "SupabaseStorageBackend",
    "get_storage",
]

import logging
from pathlib import Path
from urllib.parse import quote

from fastapi import HTTPException, UploadFile, status
import httpx

from app.config import settings
from app.storage.base import (
    ALLOWED_EXTENSIONS,
    SavedFile,
    StorageBackend,
    read_validated_upload,
)

logger = logging.getLogger("bioassist.supabase_storage")

_PLACEHOLDER_PREFIXES = ("your-", "changeme", "change-me")


def is_supabase_storage_configured() -> bool:
    """Return True when Supabase Storage URL and service-role key are configured."""
    url = (settings.SUPABASE_URL or "").strip().rstrip("/")
    key = (settings.SUPABASE_SERVICE_ROLE_KEY or "").strip()
    if not url or not key:
        return False
    lower_url = url.lower()
    lower_key = key.lower()
    if any(p in lower_url for p in ("your-project", "<project")) or any(
        lower_key.startswith(p) for p in _PLACEHOLDER_PREFIXES
    ):
        return False
    return url.startswith("http://") or url.startswith("https://")


class SupabaseStorageBackend(StorageBackend):
    """Supabase Storage v1 REST client using private bucket uploads and signed playback URLs."""

    def __init__(
        self,
        *,
        base_url: str | None = None,
        service_key: str | None = None,
        bucket: str | None = None,
    ) -> None:
        self.base_url = (base_url if base_url is not None else settings.SUPABASE_URL).strip().rstrip("/")
        self.service_key = (
            service_key if service_key is not None else settings.SUPABASE_SERVICE_ROLE_KEY
        ).strip()
        self.bucket = (bucket if bucket is not None else settings.SUPABASE_VIDEO_BUCKET).strip() or "product-videos"

    def _require_configured(self) -> None:
        if not self.base_url or not self.service_key:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=(
                    "Supabase Storage is not configured. Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, "
                    "and SUPABASE_VIDEO_BUCKET in backend/.env."
                ),
            )

    def _headers(self, content_type: str | None = None) -> dict[str, str]:
        headers = {
            "Authorization": f"Bearer {self.service_key}",
            "apikey": self.service_key,
        }
        if content_type:
            headers["Content-Type"] = content_type
        return headers

    def upload_bytes(self, object_path: str, data: bytes, content_type: str) -> str:
        """Upload binary payload to private Supabase Storage bucket and return storage path."""
        self._require_configured()
        clean_path = object_path.lstrip("/")
        encoded_path = quote(clean_path, safe="/")
        url = f"{self.base_url}/storage/v1/object/{quote(self.bucket)}/{encoded_path}"
        headers = self._headers(content_type)
        headers["x-upsert"] = "true"

        try:
            with httpx.Client(timeout=120.0) as client:
                resp = client.post(url, content=data, headers=headers)
        except Exception as exc:
            logger.warning("Supabase Storage upload error: %s", type(exc).__name__)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Supabase Storage upload failed ({type(exc).__name__}).",
            ) from exc

        if resp.status_code not in (200, 201):
            logger.warning("Supabase Storage upload rejected with status=%s", resp.status_code)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Supabase Storage upload failed (HTTP {resp.status_code}).",
            )
        return clean_path

    def create_signed_url(self, object_path: str, expires_in: int | None = None) -> str:
        """Generate a short-lived signed download/playback URL for a private bucket object."""
        self._require_configured()
        clean_path = object_path.lstrip("/")
        encoded_path = quote(clean_path, safe="/")
        ttl = int(expires_in or settings.VIDEO_SIGNED_URL_EXPIRES_SECONDS)
        url = f"{self.base_url}/storage/v1/object/sign/{quote(self.bucket)}/{encoded_path}"

        try:
            with httpx.Client(timeout=20.0) as client:
                resp = client.post(
                    url,
                    json={"expiresIn": ttl},
                    headers=self._headers("application/json"),
                )
        except Exception as exc:
            logger.warning("Supabase signed URL error: %s", type(exc).__name__)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Could not generate video playback URL ({type(exc).__name__}).",
            ) from exc

        if resp.status_code != 200:
            logger.warning("Supabase signed URL rejected with status=%s", resp.status_code)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Could not generate video playback URL (HTTP {resp.status_code}).",
            )

        payload = resp.json()
        signed_rel = payload.get("signedURL") or payload.get("signedUrl") or ""
        if not signed_rel:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Supabase Storage did not return a signedURL.",
            )
        if signed_rel.startswith("http://") or signed_rel.startswith("https://"):
            return signed_rel
        if not signed_rel.startswith("/storage/v1"):
            signed_rel = f"/storage/v1{signed_rel if signed_rel.startswith('/') else '/' + signed_rel}"
        return f"{self.base_url}{signed_rel}"

    def delete_object(self, object_path: str) -> None:
        """Delete an object from Supabase Storage bucket."""
        self._require_configured()
        clean_path = object_path.lstrip("/")
        url = f"{self.base_url}/storage/v1/object/{quote(self.bucket)}"
        try:
            with httpx.Client(timeout=20.0) as client:
                resp = client.request(
                    "DELETE",
                    url,
                    json={"prefixes": [clean_path]},
                    headers=self._headers("application/json"),
                )
        except Exception as exc:
            logger.warning("Supabase Storage delete error: %s", type(exc).__name__)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Supabase Storage delete failed ({type(exc).__name__}).",
            ) from exc

        if resp.status_code not in (200, 204, 404):
            logger.warning("Supabase Storage delete returned status=%s", resp.status_code)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Supabase Storage delete failed (HTTP {resp.status_code}).",
            )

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
        object_path = f"{kind}/{entity_id}/{stored_name}"
        content_type = upload.content_type or "application/octet-stream"
        self.upload_bytes(object_path, data, content_type)
        size_kb = max(1, (len(data) + 1023) // 1024) if data else 0
        return SavedFile(
            name=display_name,
            stored_name=stored_name,
            size_kb=size_kb,
            content_type=content_type,
            relative_path=object_path,
        )

    def resolve_local_path(self, kind: str, entity_id: str, stored_name: str) -> Path:
        raise NotImplementedError("SupabaseStorageBackend uses remote signed URLs.")

    def resolve_relative_path(self, relative_path: str) -> Path:
        raise NotImplementedError("SupabaseStorageBackend uses remote signed URLs.")

    def delete_file(self, kind: str, entity_id: str, stored_name: str) -> None:
        self.delete_object(f"{kind}/{entity_id}/{stored_name}")

    def delete_relative_path(self, relative_path: str) -> None:
        self.delete_object(relative_path)

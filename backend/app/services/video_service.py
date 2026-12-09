from pathlib import Path
from fastapi import HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.models.product import Product
from app.models.product_video import ProductVideo
from app.models.user import User, utc_now
from app.schemas.product import ProductVideoOut
from app.storage.base import read_validated_video_upload
from app.storage.local import LocalStorageBackend
from app.storage.supabase import SupabaseStorageBackend, is_supabase_storage_configured


def _build_playback_url(video: ProductVideo) -> str:
    if video.storage_backend == "supabase":
        if not is_supabase_storage_configured():
            return ""
        return SupabaseStorageBackend().create_signed_url(video.storage_path)
    stored_name = Path(video.storage_path).name
    return f"/api/files/videos/{video.product_id}/{stored_name}"


def serialize_video(video: ProductVideo | None) -> ProductVideoOut | None:
    """Serialize a ProductVideo row with a playback URL (Supabase signed URL or protected stream)."""
    if video is None:
        return None
    playback_url = ""
    try:
        playback_url = _build_playback_url(video)
    except HTTPException:
        playback_url = ""
    return ProductVideoOut(
        id=video.id,
        product_id=video.product_id,
        storage_backend=video.storage_backend,
        storage_path=video.storage_path,
        original_filename=video.original_filename,
        mime_type=video.mime_type,
        file_size=int(video.file_size or 0),
        playback_url=playback_url,
        created_at=video.created_at,
        updated_at=video.updated_at,
    )


async def upload_product_video(
    db: Session,
    *,
    product: Product,
    upload: UploadFile,
    admin: User,
) -> ProductVideoOut:
    """Validate and upload/replace a product instructional video in Supabase Storage or local protected storage."""
    max_bytes = int(settings.MAX_VIDEO_UPLOAD_MB) * 1024 * 1024
    display_name, stored_name, mime_type, data = await read_validated_video_upload(
        upload, max_bytes=max_bytes
    )

    use_supabase = is_supabase_storage_configured()
    if not use_supabase and settings.STORAGE_BACKEND.strip().lower() == "supabase":
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Supabase Storage credentials are missing. Configure SUPABASE_URL and "
                "SUPABASE_SERVICE_ROLE_KEY in backend/.env."
            ),
        )

    existing = db.scalar(select(ProductVideo).where(ProductVideo.product_id == product.id))

    if use_supabase:
        storage_backend = "supabase"
        storage_path = f"products/{product.id}/{stored_name}"
        SupabaseStorageBackend().upload_bytes(storage_path, data, mime_type)
    else:
        storage_backend = "local"
        local = LocalStorageBackend(settings.UPLOAD_DIR)
        target = local._safe_segments("videos", product.id, stored_name)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        storage_path = target.relative_to(local.base_dir).as_posix()

    old_backend = existing.storage_backend if existing else None
    old_path = existing.storage_path if existing else None

    now = utc_now()
    if existing:
        existing.storage_backend = storage_backend
        existing.storage_path = storage_path
        existing.original_filename = display_name
        existing.mime_type = mime_type
        existing.file_size = len(data)
        existing.uploaded_by = admin.id
        existing.updated_at = now
        video_row = existing
    else:
        video_row = ProductVideo(
            product_id=product.id,
            storage_backend=storage_backend,
            storage_path=storage_path,
            original_filename=display_name,
            mime_type=mime_type,
            file_size=len(data),
            uploaded_by=admin.id,
            created_at=now,
            updated_at=now,
        )
        db.add(video_row)

    try:
        db.commit()
        db.refresh(video_row)
    except Exception:
        db.rollback()
        _delete_object_best_effort(storage_backend, storage_path)
        raise

    if old_path and (old_backend != storage_backend or old_path != storage_path):
        _delete_object_best_effort(old_backend or "local", old_path)

    return serialize_video(video_row)  # type: ignore[return-value]


def _delete_object_best_effort(storage_backend: str, storage_path: str) -> None:
    try:
        if storage_backend == "supabase" and is_supabase_storage_configured():
            SupabaseStorageBackend().delete_object(storage_path)
        elif storage_backend == "local":
            LocalStorageBackend(settings.UPLOAD_DIR).delete_relative_path(storage_path)
    except Exception:
        pass


def delete_product_video(db: Session, *, product: Product) -> dict:
    """Remove an existing product video from storage and the database."""
    video = db.scalar(select(ProductVideo).where(ProductVideo.product_id == product.id))
    if not video:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product video not found")

    backend_name = video.storage_backend
    storage_path = video.storage_path
    video_id = video.id

    db.delete(video)
    db.commit()
    _delete_object_best_effort(backend_name, storage_path)
    return {"deleted": True, "id": video_id, "product_id": product.id, "detail": "Product video deleted."}

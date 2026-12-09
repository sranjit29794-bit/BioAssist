from pathlib import Path
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, require_role
from app.models.knowledge import KnowledgeDocument
from app.models.product_video import ProductVideo
from app.models.user import User
from app.storage import get_storage
from app.schemas.product import (
    CategoryListResponse,
    ProductCreate,
    ProductDeleteResponse,
    ProductListResponse,
    ProductOut,
    ProductUpdate,
    ProductVideoOut,
)
from app.services import product_service, video_service

router = APIRouter(tags=["products"])


@router.get("/products", response_model=ProductListResponse)
def list_products(
    q: str | None = Query(default=None),
    category: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProductListResponse:
    """List catalog products (active only for distributors; filterable for admins)."""
    items = product_service.list_products(
        db,
        is_admin=current_user.role == "ADMIN",
        q=q,
        category=category,
        status_filter=status_filter,
    )
    return ProductListResponse(items=items, total=len(items))


@router.get("/products/categories", response_model=CategoryListResponse)
def list_categories(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CategoryListResponse:
    """List distinct product categories."""
    return CategoryListResponse(
        items=product_service.list_categories(db, is_admin=current_user.role == "ADMIN")
    )


@router.get("/products/{product_id}", response_model=ProductOut)
def get_product(
    product_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProductOut:
    """Retrieve full product details, specs, and associated manuals."""
    is_admin = current_user.role == "ADMIN"
    product = product_service.get_product_or_404(db, product_id, is_admin=is_admin)
    return product_service.serialize_product(db, product, is_admin=is_admin)


@router.post("/admin/products", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
@router.post("/products", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
def create_product(
    payload: ProductCreate,
    _: User = Depends(require_role("ADMIN")),
    db: Session = Depends(get_db),
) -> ProductOut:
    """Create a new product entry (ADMIN only)."""
    return product_service.create_product(db, payload)


@router.put("/admin/products/{product_id}", response_model=ProductOut)
@router.patch("/admin/products/{product_id}", response_model=ProductOut)
@router.put("/products/{product_id}", response_model=ProductOut)
@router.patch("/products/{product_id}", response_model=ProductOut)
def update_product(
    product_id: str,
    payload: ProductUpdate,
    _: User = Depends(require_role("ADMIN")),
    db: Session = Depends(get_db),
) -> ProductOut:
    """Update an existing product (ADMIN only)."""
    return product_service.update_product(db, product_id, payload)


@router.delete("/admin/products/{product_id}", response_model=ProductDeleteResponse)
@router.delete("/products/{product_id}", response_model=ProductDeleteResponse)
def delete_product(
    product_id: str,
    _: User = Depends(require_role("ADMIN")),
    db: Session = Depends(get_db),
) -> ProductDeleteResponse:
    """Delete a product if not referenced by tickets or manuals (ADMIN only)."""
    deleted_id = product_service.delete_product(db, product_id)
    return ProductDeleteResponse(id=deleted_id)


@router.get("/products/{product_id}/video", response_model=ProductVideoOut)
def get_product_video(
    product_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProductVideoOut:
    """Return instructional video metadata and fresh playback URL for an accessible product."""
    is_admin = current_user.role == "ADMIN"
    product = product_service.get_product_or_404(db, product_id, is_admin=is_admin)
    video = db.scalar(select(ProductVideo).where(ProductVideo.product_id == product.id))
    if not video:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product video not found")
    serialized = video_service.serialize_video(video)
    assert serialized is not None
    return serialized


@router.get("/products/{product_id}/manuals/{doc_id}/download")
def download_product_manual_for_portal(
    product_id: str,
    doc_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FileResponse:
    """Allow distributors and admins to download an active indexed manual for an accessible product."""
    is_admin = current_user.role == "ADMIN"
    product = product_service.get_product_or_404(db, product_id, is_admin=is_admin)
    doc = db.get(KnowledgeDocument, doc_id)
    if not doc or doc.product_id != product.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Manual not found")
    if not is_admin and (doc.status != "indexed" or not doc.is_active):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Manual not available")
    stored_name = Path(doc.file_path).name
    path = get_storage().resolve_local_path("manuals", doc.id, stored_name)
    return FileResponse(
        path=path,
        media_type="application/pdf",
        filename=f"{doc.title}.pdf",
        content_disposition_type="attachment",
    )


@router.post("/admin/products/{product_id}/video", response_model=ProductVideoOut)
@router.post("/products/{product_id}/video", response_model=ProductVideoOut)
async def upload_or_replace_product_video(
    product_id: str,
    file: UploadFile = File(...),
    admin: User = Depends(require_role("ADMIN")),
    db: Session = Depends(get_db),
) -> ProductVideoOut:
    """Upload or replace a product's instructional video (ADMIN only)."""
    product = product_service.get_product_or_404(db, product_id, is_admin=True)
    return await video_service.upload_product_video(db, product=product, upload=file, admin=admin)


@router.delete("/admin/products/{product_id}/video")
@router.delete("/products/{product_id}/video")
def remove_product_video(
    product_id: str,
    _: User = Depends(require_role("ADMIN")),
    db: Session = Depends(get_db),
) -> dict:
    """Delete a product's instructional video from storage and DB (ADMIN only)."""
    product = product_service.get_product_or_404(db, product_id, is_admin=True)
    return video_service.delete_product_video(db, product=product)

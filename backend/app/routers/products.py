from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, require_role
from app.models.user import User
from app.schemas.product import (
    CategoryListResponse,
    ProductCreate,
    ProductDeleteResponse,
    ProductListResponse,
    ProductOut,
    ProductUpdate,
)
from app.services import product_service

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

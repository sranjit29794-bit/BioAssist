import re
from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models.knowledge import KnowledgeDocument
from app.models.product import Product
from app.models.ticket import Ticket
from app.schemas.product import (
    ProductCreate,
    ProductManualItem,
    ProductOut,
    ProductSpecItem,
    ProductUpdate,
)


def _derive_summary(description: str) -> str:
    text = " ".join((description or "").split())
    if len(text) <= 140:
        return text
    return text[:137].rstrip() + "..."


def _normalize_specs(raw_specs: list | dict | None) -> list[ProductSpecItem]:
    if not raw_specs:
        return []
    if isinstance(raw_specs, dict):
        return [ProductSpecItem(label=str(k), value=str(v)) for k, v in raw_specs.items()]
    items: list[ProductSpecItem] = []
    for entry in raw_specs:
        if isinstance(entry, ProductSpecItem):
            items.append(entry)
        elif isinstance(entry, dict) and entry.get("label") and entry.get("value") is not None:
            items.append(ProductSpecItem(label=str(entry["label"]), value=str(entry["value"])))
    return items


def _generate_sku(db: Session, name: str) -> str:
    words = [part for part in re.split(r"[^A-Za-z0-9]+", name.upper()) if part]
    prefix = "".join(w[:3] for w in words[:2]) or "BIO"
    count = (db.scalar(select(func.count()).select_from(Product)) or 0) + 100
    candidate = f"{prefix}-{count}"
    while db.scalar(select(Product).where(Product.sku == candidate)):
        count += 1
        candidate = f"{prefix}-{count}"
    return candidate


def _manuals_for_product(db: Session, product_id: str, include_all: bool) -> list[ProductManualItem]:
    stmt = (
        select(KnowledgeDocument)
        .where(KnowledgeDocument.product_id == product_id)
        .order_by(KnowledgeDocument.uploaded_at.desc())
    )
    if not include_all:
        stmt = stmt.where(KnowledgeDocument.status == "indexed")
    docs = db.scalars(stmt).all()
    return [
        ProductManualItem(
            id=doc.id,
            title=doc.title,
            version=doc.version,
            pages=doc.chunk_count or 0,
            updated_at=doc.uploaded_at,
        )
        for doc in docs
    ]


def serialize_product(db: Session, product: Product, *, is_admin: bool = False) -> ProductOut:
    """Serialize a Product model together with derived UI fields and product manuals."""
    return ProductOut(
        id=product.id,
        sku=product.sku,
        name=product.name,
        category=product.category,
        status=product.status,
        summary=_derive_summary(product.description),
        description=product.description,
        specs=_normalize_specs(product.specs),
        tests_per_hour=product.tests_per_hour or 0,
        sample_capacity=product.sample_capacity or 0,
        launch_date=product.launch_date,
        manuals=_manuals_for_product(db, product.id, include_all=is_admin),
        is_fictional=product.is_fictional,
    )


def list_products(
    db: Session,
    *,
    is_admin: bool,
    q: str | None = None,
    category: str | None = None,
    status_filter: str | None = None,
) -> list[ProductOut]:
    """Query products applying role-based visibility and optional search/category filters."""
    stmt = select(Product).order_by(Product.name.asc())

    if not is_admin:
        stmt = stmt.where(Product.status == "active")
    elif status_filter and status_filter != "all":
        stmt = stmt.where(Product.status == status_filter)

    if category and category.lower() != "all":
        stmt = stmt.where(Product.category == category)

    if q and q.strip():
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                Product.name.ilike(pattern),
                Product.sku.ilike(pattern),
                Product.category.ilike(pattern),
                Product.description.ilike(pattern),
            )
        )

    products = db.scalars(stmt).all()
    return [serialize_product(db, item, is_admin=is_admin) for item in products]


def list_categories(db: Session, *, is_admin: bool) -> list[str]:
    """Return sorted distinct product categories visible to the caller."""
    stmt = select(Product.category).distinct().order_by(Product.category.asc())
    if not is_admin:
        stmt = stmt.where(Product.status == "active")
    return [cat for cat in db.scalars(stmt).all() if cat]


def get_product_or_404(db: Session, product_id: str, *, is_admin: bool) -> Product:
    """Resolve a product by UUID or SKU, hiding inactive products from distributors."""
    product = db.scalar(
        select(Product).where(or_(Product.id == product_id, Product.sku == product_id))
    )
    if not product or (not is_admin and product.status != "active"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    return product


def create_product(db: Session, payload: ProductCreate) -> ProductOut:
    """Create a new product entry, enforcing SKU uniqueness."""
    sku = payload.sku or _generate_sku(db, payload.name)
    if db.scalar(select(Product).where(Product.sku == sku)):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="SKU already exists")

    product = Product(
        sku=sku,
        name=payload.name.strip(),
        category=payload.category.strip(),
        status=payload.status,
        description=payload.description.strip(),
        specs=[item.model_dump() for item in payload.specs],
        tests_per_hour=payload.tests_per_hour,
        sample_capacity=payload.sample_capacity,
        launch_date=payload.launch_date,
        is_fictional=payload.is_fictional,
    )
    db.add(product)
    db.commit()
    db.refresh(product)
    return serialize_product(db, product, is_admin=True)


def update_product(db: Session, product_id: str, payload: ProductUpdate) -> ProductOut:
    """Update product fields for an existing product."""
    product = get_product_or_404(db, product_id, is_admin=True)

    if payload.sku is not None:
        cleaned_sku = payload.sku.strip() or None
        if cleaned_sku and cleaned_sku != product.sku:
            if db.scalar(select(Product).where(Product.sku == cleaned_sku)):
                raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="SKU already exists")
        product.sku = cleaned_sku
    if payload.name is not None:
        product.name = payload.name.strip()
    if payload.category is not None:
        product.category = payload.category.strip()
    if payload.status is not None:
        product.status = payload.status
    if payload.description is not None:
        product.description = payload.description.strip()
    if payload.specs is not None:
        product.specs = [item.model_dump() for item in payload.specs]
    if payload.tests_per_hour is not None:
        product.tests_per_hour = payload.tests_per_hour
    if payload.sample_capacity is not None:
        product.sample_capacity = payload.sample_capacity
    if payload.launch_date is not None:
        product.launch_date = payload.launch_date
    if payload.is_fictional is not None:
        product.is_fictional = payload.is_fictional

    db.add(product)
    db.commit()
    db.refresh(product)
    return serialize_product(db, product, is_admin=True)


def delete_product(db: Session, product_id: str) -> str:
    """Delete a product unless referenced by existing support tickets or manuals (returns 409)."""
    product = get_product_or_404(db, product_id, is_admin=True)

    ticket_refs = db.scalar(
        select(func.count()).select_from(Ticket).where(Ticket.product_id == product.id)
    ) or 0
    if ticket_refs > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete product referenced by existing tickets.",
        )

    manual_refs = db.scalar(
        select(func.count())
        .select_from(KnowledgeDocument)
        .where(KnowledgeDocument.product_id == product.id)
    ) or 0
    if manual_refs > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete product referenced by uploaded manuals.",
        )

    deleted_id = product.id
    db.delete(product)
    db.commit()
    return deleted_id

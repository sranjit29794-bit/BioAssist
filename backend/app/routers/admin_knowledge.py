from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, UploadFile, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import require_role
from app.models.user import User
from app.schemas.knowledge import (
    KnowledgeManualDeleteResponse,
    KnowledgeManualListResponse,
    KnowledgeManualOut,
)
from app.services import knowledge_service

router = APIRouter(
    prefix="/admin/knowledge",
    tags=["admin-knowledge"],
    dependencies=[Depends(require_role("ADMIN"))],
)


@router.get("", response_model=KnowledgeManualListResponse)
def list_manuals(db: Session = Depends(get_db)) -> KnowledgeManualListResponse:
    """List all knowledge base manuals newest first with live pipeline status."""
    items = knowledge_service.list_manuals(db)
    return KnowledgeManualListResponse(items=items, total=len(items))


@router.get("/{doc_id}", response_model=KnowledgeManualOut)
def get_manual(doc_id: str, db: Session = Depends(get_db)) -> KnowledgeManualOut:
    """Fetch a single manual's status and metadata."""
    doc, product = knowledge_service.get_manual_or_404(db, doc_id)
    return knowledge_service.serialize_manual(doc, product)


@router.post("", response_model=KnowledgeManualOut, status_code=status.HTTP_201_CREATED)
async def upload_manual(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    product_id: str | None = Form(default=None),
    product: str | None = Form(default=None),
    title: str = Form(...),
    version: str = Form(default="v1.0"),
    admin: User = Depends(require_role("ADMIN")),
    db: Session = Depends(get_db),
) -> KnowledgeManualOut:
    """Upload a PDF manual, store it locally, and queue background ingestion."""
    product_ref = product_id or product or ""
    manual_out, abs_path = await knowledge_service.create_manual_upload(
        db,
        admin=admin,
        upload=file,
        product_ref=product_ref,
        title=title,
        version=version,
    )
    background_tasks.add_task(
        knowledge_service.run_ingestion_task,
        manual_out.id,
        abs_path,
        manual_out.title,
        manual_out.product_name,
        db.get_bind(),
    )
    return manual_out


@router.delete("/{doc_id}", response_model=KnowledgeManualDeleteResponse)
def delete_manual(
    doc_id: str,
    db: Session = Depends(get_db),
) -> KnowledgeManualDeleteResponse:
    """Remove vector entries, local PDF file, and database record for a manual."""
    return knowledge_service.delete_manual_record(db, doc_id)

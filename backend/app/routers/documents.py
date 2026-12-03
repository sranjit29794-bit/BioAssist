from fastapi import APIRouter, Depends, File, Form, UploadFile, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models.user import User
from app.schemas.document import ValidationDocumentListResponse, ValidationDocumentOut
from app.services import document_service

router = APIRouter(prefix="/documents", tags=["documents"])


@router.get("", response_model=ValidationDocumentListResponse)
def list_documents(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ValidationDocumentListResponse:
    """List validation documents uploaded by the signed-in user, newest first."""
    items = document_service.list_user_documents(db, current_user)
    return ValidationDocumentListResponse(items=items, total=len(items))


@router.get("/{doc_id}", response_model=ValidationDocumentOut)
def get_document(
    doc_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ValidationDocumentOut:
    """Fetch one owned compliance document (returns 404 on other users' documents)."""
    return document_service.get_user_document_or_404(db, current_user, doc_id)


@router.post("/upload", response_model=ValidationDocumentOut, status_code=status.HTTP_201_CREATED)
@router.post("/analyse", response_model=ValidationDocumentOut, status_code=status.HTTP_201_CREATED)
async def upload_and_analyse_document(
    file: UploadFile = File(...),
    doc_type: str = Form(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ValidationDocumentOut:
    """Upload a compliance document and extract mandatory fields in a worker thread."""
    return await document_service.upload_and_validate_document(
        db,
        user=current_user,
        upload=file,
        doc_type=doc_type,
    )

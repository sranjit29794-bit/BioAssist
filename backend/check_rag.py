"""Quick CLI inspection script for PostgreSQL pgvector knowledge chunks."""
from sqlalchemy import func, select

from app.database import SessionLocal
from app.models.knowledge_chunk import KnowledgeChunk


def main() -> None:
    with SessionLocal() as db:
        total = db.scalar(select(func.count()).select_from(KnowledgeChunk)) or 0
        print("TOTAL CHUNKS:", total)
        rows = db.scalars(select(KnowledgeChunk).limit(5)).all()
        for row in rows:
            print(
                {
                    "chunk_id": row.chunk_id,
                    "product": row.product_name,
                    "document": row.document_name,
                    "version": row.document_version,
                    "page": row.page_number,
                    "active": row.active_status,
                },
                "|",
                row.content[:120].replace("\n", " "),
            )


if __name__ == "__main__":
    main()

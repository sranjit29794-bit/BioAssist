# backend/app/ai/rag.py
def ingest_manual(doc_id: str, file_path: str, title: str, product: str) -> int:
    """Extract, chunk, embed, store in ChromaDB. Returns chunk_count.
    Raises an exception on failure."""

def delete_manual(doc_id: str) -> None:
    """Remove this manual's vectors from ChromaDB."""

def answer_question(question: str) -> dict:
    """Returns {"answer": str,
                "sources": [{"document": str, "page": int, "snippet": str}],
                "abstained": bool, "suggest_ticket": bool}"""

# backend/app/ai/ocr.py
def validate_document(file_path: str, doc_type: str) -> dict:
    """Returns {"extracted": {"field": "value" or None},
                "missing_fields": ["field"],
                "status": "complete" or "incomplete"}"""
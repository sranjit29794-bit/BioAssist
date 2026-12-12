"""PostgreSQL pgvector similarity retrieval + lexical/error-code reranking for BioAssist AI manuals."""

from __future__ import annotations

import logging
import math
import re
from typing import Any

from sqlalchemy import select, text

from app.ai.rag import ingest
from app.database import open_rag_db
from app.models.knowledge_chunk import KnowledgeChunk

logger = logging.getLogger("bioassist.rag_search")

_CODE_RE = re.compile(r"\b[A-Za-z]{1,4}-\d{2,4}(?:-[A-Za-z0-9]+)?\b")
_WORD_RE = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
_STOPWORDS = {
    "the", "and", "for", "with", "that", "this", "what", "when", "where", "which",
    "how", "does", "all", "are", "was", "from", "into", "about", "mean", "list",
    "explain", "should", "can", "you", "your", "many", "much", "have",
}


def _rerank_score(base_score: float, query: str, chunk_text: str, heading: str) -> float:
    """Apply a bounded lexical & error-code boost when base similarity clears a minimal floor."""
    if base_score < 0.22:
        return base_score

    q_lower = query.lower()
    haystack = f"{heading} {chunk_text}".lower()

    codes = {c.lower() for c in _CODE_RE.findall(query)}
    code_hits = sum(1 for code in codes if code in haystack)
    code_boost = min(0.16, code_hits * 0.12)

    q_terms = {
        tok
        for tok in _WORD_RE.findall(q_lower)
        if len(tok) >= 3 and tok not in _STOPWORDS and tok not in codes
    }
    term_boost = 0.0
    if q_terms:
        hits = sum(1 for term in q_terms if term in haystack)
        heading_hits = sum(1 for term in q_terms if term in heading.lower())
        term_boost = min(0.08, (hits / len(q_terms)) * 0.05 + (heading_hits / len(q_terms)) * 0.04)

    return max(0.0, min(1.0, base_score + code_boost + term_boost))


def _cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    if not vec_a or not vec_b or len(vec_a) != len(vec_b):
        return 0.0
    dot = sum(float(a) * float(b) for a, b in zip(vec_a, vec_b))
    norm_a = math.sqrt(sum(float(a) * float(a) for a in vec_a))
    norm_b = math.sqrt(sum(float(b) * float(b) for b in vec_b))
    if norm_a <= 0.0 or norm_b <= 0.0:
        return 0.0
    return max(0.0, min(1.0, dot / (norm_a * norm_b)))


def _search_pgvector(
    cleaned_q: str,
    query_vector: list[float],
    *,
    k: int,
    product: str | None = None,
    product_id: str | None = None,
    active_only: bool = True,
) -> list[dict]:
    candidate_k = max(int(k) * 3, 12)
    rows_raw: list[dict[str, Any]] = []

    with open_rag_db() as db:
        dialect = db.bind.dialect.name if db.bind is not None else ""
        if dialect == "postgresql":
            qvec_literal = "[" + ",".join(repr(float(x)) for x in query_vector) + "]"
            sql = text(
                """
                SELECT
                    chunk_id,
                    document_id,
                    product_id,
                    product_name,
                    document_name,
                    document_version,
                    document_type,
                    page_number,
                    section_heading,
                    chunk_index,
                    content,
                    score
                FROM public.match_knowledge_chunks(
                    CAST(:query_embedding AS vector),
                    :match_count,
                    :filter_product_id,
                    :filter_product_name,
                    :only_active
                )
                """
            )
            fetched = db.execute(
                sql,
                {
                    "query_embedding": qvec_literal,
                    "match_count": candidate_k,
                    "filter_product_id": product_id or None,
                    "filter_product_name": None if product_id else (product or None),
                    "only_active": bool(active_only),
                },
            ).mappings()
            for r in fetched:
                rows_raw.append(
                    {
                        "content": r["content"],
                        "document_name": r["document_name"],
                        "document_id": r["document_id"],
                        "document_version": r["document_version"],
                        "document_type": r["document_type"],
                        "product_id": r["product_id"],
                        "product_name": r["product_name"],
                        "page_number": int(r["page_number"]),
                        "section_heading": r["section_heading"] or "General",
                        "chunk_index": int(r["chunk_index"]),
                        "base_score": max(0.0, min(1.0, float(r["score"]))),
                    }
                )
        else:
            stmt = select(KnowledgeChunk)
            if active_only:
                stmt = stmt.where(KnowledgeChunk.active_status.is_(True))
            if product_id:
                stmt = stmt.where(KnowledgeChunk.product_id == product_id)
            elif product:
                stmt = stmt.where(KnowledgeChunk.product_name == product)

            candidates = db.scalars(stmt).all()
            scored_rows = []
            for row in candidates:
                emb = [float(x) for x in (row.embedding or [])]
                sim = _cosine_similarity(query_vector, emb)
                scored_rows.append((sim, row))
            scored_rows.sort(key=lambda pair: pair[0], reverse=True)
            for sim, row in scored_rows[:candidate_k]:
                rows_raw.append(
                    {
                        "content": row.content,
                        "document_name": row.document_name,
                        "document_id": row.document_id,
                        "document_version": row.document_version,
                        "document_type": row.document_type,
                        "product_id": row.product_id,
                        "product_name": row.product_name,
                        "page_number": int(row.page_number),
                        "section_heading": row.section_heading or "General",
                        "chunk_index": int(row.chunk_index),
                        "base_score": sim,
                    }
                )

    results: list[dict] = []
    for item in rows_raw:
        doc_text = item["content"]
        if not isinstance(doc_text, str) or not doc_text.strip():
            continue
        title = item["document_name"]
        if not isinstance(title, str) or not title.strip():
            continue
        section_heading = str(item.get("section_heading") or "General")
        final_score = _rerank_score(item["base_score"], cleaned_q, doc_text, section_heading)
        results.append(
            {
                "text": doc_text,
                "document": title,
                "doc_id": str(item.get("document_id") or ""),
                "document_version": str(item.get("document_version") or "v1.0"),
                "document_type": str(item.get("document_type") or "Approved manual"),
                "product_id": str(item.get("product_id") or ""),
                "product_name": str(item.get("product_name") or ""),
                "page": int(item["page_number"]),
                "section_heading": section_heading,
                "chunk_index": int(item.get("chunk_index") or 0),
                "score": final_score,
            }
        )

    results.sort(key=lambda r: r["score"], reverse=True)
    return results[:k]


def search(
    question: str,
    k: int = 8,
    product: str | None = None,
    product_id: str | None = None,
    active_only: bool = True,
) -> list[dict]:
    """Query pgvector knowledge_chunks with metadata filters and lexical reranking."""
    cleaned_q = (question or "").strip()
    if k <= 0 or not cleaned_q:
        return []

    try:
        embedder = ingest.get_embedder()
        encoded = embedder.encode(
            [cleaned_q],
            batch_size=1,
            normalize_embeddings=True,
            show_progress_bar=False,
        )
        if hasattr(encoded, "tolist"):
            encoded = encoded.tolist()
        query_vector = [float(x) for x in encoded[0]]

        return _search_pgvector(
            cleaned_q,
            query_vector,
            k=k,
            product=product,
            product_id=product_id,
            active_only=active_only,
        )
    except Exception as exc:
        logger.warning("pgvector retrieval failed: %s", type(exc).__name__)
        return []

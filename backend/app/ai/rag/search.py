"""ChromaDB vector retrieval + lightweight lexical/error-code reranking for BioAssist AI manuals."""

from __future__ import annotations

import logging
import re
from typing import Any

from app.ai.rag import ingest

logger = logging.getLogger("bioassist.chroma_search")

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

    # Strong boost when exact error/part code matches (e.g., W-103, BM-CART-940X)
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


def search(
    question: str,
    k: int = 8,
    product: str | None = None,
    product_id: str | None = None,
    active_only: bool = True,
) -> list[dict]:
    """Query Chroma 'manuals' collection with metadata filters and lexical reranking."""
    cleaned_q = (question or "").strip()
    if k <= 0 or not cleaned_q:
        return []

    try:
        collection = ingest.get_collection(create=False)
        if collection is None:
            return []

        total = int(collection.count())
        if total <= 0:
            return []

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

        candidate_k = min(total, max(int(k) * 3, 12))
        query_kwargs: dict[str, Any] = {
            "query_embeddings": [query_vector],
            "n_results": candidate_k,
            "include": ["documents", "metadatas", "distances"],
        }
        clauses: list[dict[str, Any]] = []
        if active_only:
            clauses.append({"active_status": True})
        if product_id:
            clauses.append({"product_id": product_id})
        elif product:
            clauses.append({"product": product})

        if len(clauses) == 1:
            query_kwargs["where"] = clauses[0]
        elif len(clauses) > 1:
            query_kwargs["where"] = {"$and": clauses}

        raw = collection.query(**query_kwargs)
    except Exception as exc:
        logger.warning("Chroma retrieval failed: %s", type(exc).__name__)
        return []

    docs_batch = (raw.get("documents") or [[]])[0] or []
    metas_batch = (raw.get("metadatas") or [[]])[0] or []
    dists_batch = (raw.get("distances") or [[]])[0] or []

    results: list[dict] = []
    for doc_text, meta, dist in zip(docs_batch, metas_batch, dists_batch):
        if not isinstance(doc_text, str) or not doc_text.strip():
            continue
        if not isinstance(meta, dict):
            continue
        title = meta.get("document_name") or meta.get("document") or meta.get("title")
        page_raw = meta.get("page_number") if meta.get("page_number") is not None else meta.get("page")
        if not isinstance(title, str) or not title.strip() or page_raw is None:
            continue
        try:
            page_num = int(page_raw)
            base_score = max(0.0, min(1.0, 1.0 - float(dist)))
        except (TypeError, ValueError):
            continue

        section_heading = str(meta.get("section_heading") or "General")
        final_score = _rerank_score(base_score, cleaned_q, doc_text, section_heading)

        results.append(
            {
                "text": doc_text,
                "document": title,
                "doc_id": str(meta.get("document_id") or meta.get("doc_id") or ""),
                "document_version": str(meta.get("document_version") or "v1.0"),
                "document_type": str(meta.get("document_type") or "Approved manual"),
                "product_id": str(meta.get("product_id") or ""),
                "product_name": str(meta.get("product_name") or meta.get("product") or ""),
                "page": page_num,
                "section_heading": section_heading,
                "chunk_index": int(meta.get("chunk_index") or 0),
                "score": final_score,
            }
        )

    results.sort(key=lambda item: item["score"], reverse=True)
    return results[:k]

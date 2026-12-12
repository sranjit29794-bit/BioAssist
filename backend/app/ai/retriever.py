"""Retrieval seam for BioAssist AI.

Supports RETRIEVER_BACKEND=stub|real via app.config.get_settings().
Signatures of retrieve(), ingest_manual(), and delete_manual() are FIXED.
"""
from collections import Counter
from functools import lru_cache
import importlib
import json
import logging
import math
from pathlib import Path
import re
import time

from app.config import get_settings

logger = logging.getLogger("bioassist.retriever")

_STUB_PATH = Path(__file__).resolve().parent / "stub_knowledge.json"

_STOPWORDS = {
    "a", "about", "an", "and", "are", "as", "at", "be", "by", "can", "do", "does",
    "for", "from", "how", "i", "if", "in", "into", "is", "it", "its", "me",
    "my", "needed", "of", "often", "on", "or", "should", "tell", "that", "the",
    "their", "there", "these", "this", "to", "us", "was", "we", "what",
    "when", "where", "which", "who", "why", "will", "with", "you", "your",
}

_TOKEN_RE = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")


def _tokenize(text: str) -> list[str]:
    """Extract normalized terms and compact alphanumeric model variants without heavy deps."""
    raw_tokens = _TOKEN_RE.findall((text or "").lower())
    tokens: list[str] = []
    for tok in raw_tokens:
        if tok in _STOPWORDS:
            continue
        tokens.append(tok)
        if "-" in tok:
            compact = tok.replace("-", "")
            if compact not in _STOPWORDS:
                tokens.append(compact)
    return tokens


@lru_cache(maxsize=1)
def _load_stub_corpus() -> tuple[list[dict], dict[str, float]]:
    data = json.loads(_STUB_PATH.read_text(encoding="utf-8"))
    raw_chunks = data.get("chunks", []) if isinstance(data, dict) else data
    doc_freq: Counter[str] = Counter()
    indexed_chunks: list[dict] = []
    n_docs = max(1, len(raw_chunks))

    for item in raw_chunks:
        combined = f"{item.get('document', '')} {item.get('text', '')}"
        tokens = _tokenize(combined)
        tf = Counter(tokens)
        for term in tf:
            doc_freq[term] += 1
        indexed_chunks.append(
            {
                "document": str(item["document"]),
                "page": int(item["page"]),
                "text": str(item["text"]),
                "tf": tf,
            }
        )

    idf = {
        term: math.log((n_docs + 1) / (df + 1)) + 1.0
        for term, df in doc_freq.items()
    }
    for chunk in indexed_chunks:
        vec = {term: (1.0 + math.log(count)) * idf[term] for term, count in chunk["tf"].items()}
        norm = math.sqrt(sum(w * w for w in vec.values())) or 1.0
        chunk["vec"] = vec
        chunk["norm"] = norm

    return indexed_chunks, idf


def retrieve(
    question: str,
    k: int = 4,
    *,
    product_id: str | None = None,
    product: str | None = None,
    active_only: bool = True,
) -> list[dict]:
    """Retrieve the top-k relevant documentation chunks for a user question.

    Contract (FIXED seam):
        Returns list of dicts with keys:
        [{"text": str, "document": str, "page": int, "score": float}]
        where score is normalized to [0.0, 1.0] (higher = better), or [] if nothing matches.
    """
    if get_settings().RETRIEVER_BACKEND.strip().lower() == "real":
        try:
            from app.ai.rag import search as rag_search

            return rag_search.search(
                question,
                k=k,
                product=product,
                product_id=product_id,
                active_only=active_only,
            )
        except Exception as exc:
            logger.warning("Real retriever failed, falling back to abstain: %s", type(exc).__name__)
            return []

    if k <= 0:
        return []
    q_tokens = _tokenize(question)
    if not q_tokens:
        return []

    chunks, idf = _load_stub_corpus()
    if not chunks:
        return []

    default_oov_idf = math.log(len(chunks) + 1) + 1.5
    q_tf = Counter(q_tokens)
    q_vec = {
        term: (1.0 + math.log(count)) * idf.get(term, default_oov_idf)
        for term, count in q_tf.items()
    }
    q_norm = math.sqrt(sum(w * w for w in q_vec.values())) or 1.0
    unique_q_terms = set(q_tf.keys())

    scored: list[dict] = []
    for chunk in chunks:
        doc_vec = chunk["vec"]
        overlap = unique_q_terms & doc_vec.keys()
        if not overlap:
            continue

        dot = sum(q_vec[t] * doc_vec[t] for t in overlap)
        cosine = dot / (q_norm * chunk["norm"])
        coverage = len(overlap) / len(unique_q_terms)
        score = min(1.0, max(0.0, round(cosine * 1.45 * (0.45 + 0.55 * coverage), 4)))
        if score > 0.0:
            scored.append(
                {
                    "text": chunk["text"],
                    "document": chunk["document"],
                    "page": chunk["page"],
                    "score": score,
                }
            )

    scored.sort(key=lambda item: item["score"], reverse=True)
    return scored[:k]


def ingest_manual(
    doc_id: str,
    file_path: str,
    title: str,
    product: str,
    *,
    product_id: str | None = None,
    version: str = "v1.0",
    document_type: str = "Operator Manual",
    active_status: bool = True,
    status_callback=None,
) -> int:
    """Ingest and index a product manual PDF into the vector store.

    Contract (FIXED seam):
        Extract text, chunk, embed, and store vectors for `doc_id`.
        Returns the integer chunk_count; raises an exception on failure.
    """
    if get_settings().RETRIEVER_BACKEND.strip().lower() == "real":
        from app.ai.rag import ingest as rag_ingest

        result = rag_ingest.ingest_manual_detailed(
            doc_id,
            file_path,
            title,
            product,
            product_id=product_id,
            version=version,
            document_type=document_type,
            active_status=active_status,
            status_callback=status_callback,
        )
        return int(result["chunk_count"])

    time.sleep(3.5)
    try:
        fitz = importlib.import_module("fitz")
        with fitz.open(file_path) as pdf:
            return max(1, len(pdf) * 12)
    except Exception:
        pass
    return 48


def set_manual_active(doc_id: str, active: bool) -> int:
    """Update active_status metadata for all chunks of a manual in PostgreSQL pgvector."""
    if get_settings().RETRIEVER_BACKEND.strip().lower() == "real":
        from app.ai.rag import ingest as rag_ingest

        return rag_ingest.set_document_active_in_pgvector(doc_id, active)
    return 0


def delete_manual(doc_id: str) -> None:
    """Remove all indexed vector chunks associated with `doc_id` from the vector store.

    Contract (FIXED seam):
        Deletes vectors for `doc_id` cleanly; safe if absent.
    """
    settings = get_settings()
    if settings.RETRIEVER_BACKEND.strip().lower() == "real":
        from app.ai.rag import ingest as rag_ingest

        rag_ingest.delete_manual_from_pgvector(doc_id)
        return None

    return None

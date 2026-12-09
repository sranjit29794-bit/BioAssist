"""Download and cache all-MiniLM-L6-v2 and PaddleOCR models ahead of runtime.

Usage:
    python scripts/warmup_models.py
"""
import os
from pathlib import Path
import sys
import time

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

os.environ.setdefault("PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK", "True")

from app.ai.ocr_engine import engine as ocr_engine  # noqa: E402
from app.ai.rag import ingest as rag_ingest  # noqa: E402
from app.config import get_settings  # noqa: E402


def main() -> int:
    settings = get_settings()

    t0 = time.perf_counter()
    embedder = rag_ingest.get_embedder(settings.EMBEDDING_MODEL)
    emb_secs = time.perf_counter() - t0
    _ = embedder.encode(["BioAssist warmup query"], normalize_embeddings=True, show_progress_bar=False)

    t1 = time.perf_counter()
    ocr_engine.warmup()
    ocr_secs = time.perf_counter() - t1

    hf_cache = os.environ.get("HF_HOME") or str(Path.home() / ".cache" / "huggingface")
    paddlex_cache = os.environ.get("PADDLE_PDX_CACHE_HOME") or str(Path.home() / ".paddlex")
    paddle_cache = str(Path.home() / ".paddleocr")

    print(f"Embedding model '{settings.EMBEDDING_MODEL}' ready in {emb_secs:.2f}s")
    print(f"PaddleOCR engine ready in {ocr_secs:.2f}s (model-source check disabled)")
    print(f"Cache locations:")
    print(f"  HuggingFace: {hf_cache} (exists={Path(hf_cache).exists()})")
    print(f"  PaddleX:     {paddlex_cache} (exists={Path(paddlex_cache).exists()})")
    print(f"  PaddleOCR:   {paddle_cache} (exists={Path(paddle_cache).exists()})")
    return 0


if __name__ == "__main__":
    sys.exit(main())

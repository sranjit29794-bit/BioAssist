"""Standalone lazy-loading OCR engine built on PaddleOCR and PyMuPDF."""

from __future__ import annotations

from dataclasses import dataclass
import importlib
import importlib.metadata
import logging
import os
from pathlib import Path
import threading
import time
from typing import Any

from app.config import get_settings

logger = logging.getLogger(__name__)

_SUPPORTED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg"}

_DEFAULT_LANG = "en"
_DEFAULT_MAX_PAGES = 3
_DEFAULT_MIN_TEXT_CHARS = 50
_DEFAULT_RENDER_DPI = 144  # zoom 2.0x (144 / 72)
_DEFAULT_MAX_SIDE = 1600
_DEFAULT_LOW_CONF_THRESHOLD = 0.60

_engine_lock = threading.Lock()
_engine: Any = None
_engine_major_version: int | None = None


class OCRError(Exception):
    """Raised when OCR initialization, file loading, or inference fails."""


@dataclass
class OCRPage:
    """OCR or embedded-text extraction result for a single page."""

    page: int
    text: str
    confidence: float | None
    used_ocr: bool


@dataclass
class OCRResult:
    """Aggregated OCR result across all processed pages of a document."""

    pages: list[OCRPage]
    full_text: str
    avg_confidence: float | None
    low_confidence: bool


def _env_str(name: str, default: str) -> str:
    value = os.environ.get(name)
    return value.strip() if value and value.strip() else default


def _env_int(name: str, default: int) -> int:
    raw = os.environ.get(name)
    if raw is None or not raw.strip():
        return default
    try:
        return int(raw)
    except ValueError as exc:
        raise OCRError(f"Invalid integer for {name}: {raw!r}") from exc


def _env_float(name: str, default: float) -> float:
    raw = os.environ.get(name)
    if raw is None or not raw.strip():
        return default
    try:
        return float(raw)
    except ValueError as exc:
        raise OCRError(f"Invalid float for {name}: {raw!r}") from exc


def _detect_paddleocr_major_version() -> int:
    try:
        version_str = importlib.metadata.version("paddleocr")
    except importlib.metadata.PackageNotFoundError as exc:
        raise OCRError("paddleocr package metadata not found; is paddleocr installed?") from exc

    major_part = version_str.strip().split(".", 1)[0]
    digits = ""
    for ch in major_part:
        if ch.isdigit():
            digits += ch
        else:
            break
    if not digits:
        raise OCRError(f"Unable to parse paddleocr version: {version_str!r}")
    major = int(digits)
    if major not in (2, 3):
        raise OCRError(f"Unsupported paddleocr major version {major} ({version_str!r})")
    return major


def _get_engine() -> tuple[Any, int]:
    """Return the lazily initialized PaddleOCR singleton and its major version."""
    global _engine, _engine_major_version
    if _engine is not None and _engine_major_version is not None:
        return _engine, _engine_major_version

    with _engine_lock:
        if _engine is not None and _engine_major_version is not None:
            return _engine, _engine_major_version

        if get_settings().OCR_DISABLE_MODEL_SOURCE_CHECK:
            os.environ.setdefault("PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK", "True")

        try:
            paddleocr_mod = importlib.import_module("paddleocr")
            paddle_cls = getattr(paddleocr_mod, "PaddleOCR")
        except Exception as exc:
            raise OCRError(f"Failed to import paddleocr: {type(exc).__name__}") from exc

        major = _detect_paddleocr_major_version()
        lang = _env_str("OCR_LANG", _DEFAULT_LANG)

        try:
            if major == 3:
                instance = paddle_cls(
                    lang=lang,
                    use_doc_orientation_classify=True,
                    use_doc_unwarping=False,
                    enable_mkldnn=False,
                )
            else:
                instance = paddle_cls(use_angle_cls=True, lang=lang)
        except Exception as exc:
            raise OCRError(f"Failed to initialize PaddleOCR v{major}: {type(exc).__name__}") from exc

        _engine = instance
        _engine_major_version = major
        return _engine, _engine_major_version


def warmup() -> None:
    """Load the PaddleOCR engine singleton once ahead of requests."""
    _get_engine()


def preload_ocr() -> None:
    """Preload the PaddleOCR engine singleton safely; errors are logged as type only."""
    try:
        if get_settings().OCR_BACKEND.strip().lower() == "real":
            warmup()
    except Exception as exc:
        logger.warning("Background OCR preload failed: %s", type(exc).__name__)


def _extract_from_v3_result(raw: Any) -> tuple[str, float]:
    texts: list[str] = []
    scores: list[float] = []

    items = raw if isinstance(raw, (list, tuple)) else [raw]
    for item in items:
        if item is None:
            continue
        payload = item
        if hasattr(item, "get") and "res" in item and isinstance(item.get("res"), dict):
            payload = item["res"]
        elif hasattr(item, "json") and isinstance(getattr(item, "json"), dict):
            res = item.json.get("res")
            if isinstance(res, dict):
                payload = res

        rec_texts = (
            payload.get("rec_texts")
            if isinstance(payload, dict)
            else getattr(payload, "rec_texts", None)
        )
        rec_scores = (
            payload.get("rec_scores")
            if isinstance(payload, dict)
            else getattr(payload, "rec_scores", None)
        )

        if rec_texts:
            for t in rec_texts:
                if t is not None and str(t).strip():
                    texts.append(str(t).strip())
        if rec_scores:
            for s in rec_scores:
                try:
                    scores.append(float(s))
                except (TypeError, ValueError):
                    continue

    joined = "\n".join(texts).strip()
    conf = (sum(scores) / len(scores)) if scores else 0.0
    return joined, conf


def _extract_from_v2_result(raw: Any) -> tuple[str, float]:
    texts: list[str] = []
    scores: list[float] = []

    if not raw:
        return "", 0.0

    for page_lines in raw:
        if not page_lines:
            continue
        for line in page_lines:
            if not isinstance(line, (list, tuple)) or len(line) < 2:
                continue
            recognized = line[1]
            if not isinstance(recognized, (list, tuple)) or len(recognized) < 2:
                continue
            text_val, score_val = recognized[0], recognized[1]
            if text_val is not None and str(text_val).strip():
                texts.append(str(text_val).strip())
            try:
                scores.append(float(score_val))
            except (TypeError, ValueError):
                continue

    joined = "\n".join(texts).strip()
    conf = (sum(scores) / len(scores)) if scores else 0.0
    return joined, conf


def _run_ocr_on_image(image: Any) -> tuple[str, float]:
    engine, major = _get_engine()
    try:
        if major == 3:
            raw = engine.predict(image)
            return _extract_from_v3_result(raw)
        raw = engine.ocr(image, cls=True)
        return _extract_from_v2_result(raw)
    except OCRError:
        raise
    except Exception as exc:
        raise OCRError(f"OCR inference failed: {type(exc).__name__}") from exc


def _downscale_image(image: Any, max_side: int, cv2_mod: Any) -> Any:
    height, width = image.shape[:2]
    longest = max(height, width)
    if longest <= max_side or max_side <= 0:
        return image
    scale = max_side / float(longest)
    new_w = max(1, int(round(width * scale)))
    new_h = max(1, int(round(height * scale)))
    return cv2_mod.resize(image, (new_w, new_h), interpolation=cv2_mod.INTER_AREA)


def _process_pdf(
    file_path: Path,
    prefer_text_layer: bool,
    max_pages: int,
    min_text_chars: int,
    render_dpi: int,
    max_side: int,
) -> list[OCRPage]:
    try:
        fitz = importlib.import_module("fitz")
    except Exception as exc:
        raise OCRError(f"PyMuPDF (fitz) is required for PDF OCR: {type(exc).__name__}") from exc

    pages: list[OCRPage] = []
    try:
        doc = fitz.open(str(file_path))
    except Exception as exc:
        raise OCRError(f"Failed to open PDF: {type(exc).__name__}") from exc

    try:
        if getattr(doc, "is_encrypted", False):
            raise OCRError("Encrypted PDFs are not supported")

        total_to_read = min(len(doc), max(0, max_pages))
        zoom = render_dpi / 72.0
        matrix = fitz.Matrix(zoom, zoom)

        for idx in range(total_to_read):
            page = doc[idx]
            embedded = (page.get_text("text") or "").strip()
            if prefer_text_layer and len(embedded) >= min_text_chars:
                pages.append(
                    OCRPage(
                        page=idx + 1,
                        text=embedded,
                        confidence=None,
                        used_ocr=False,
                    )
                )
                continue

            try:
                cv2_mod = importlib.import_module("cv2")
                np_mod = importlib.import_module("numpy")
            except Exception as exc:
                raise OCRError(f"OpenCV and NumPy are required to OCR scanned PDF pages: {type(exc).__name__}") from exc

            pix = page.get_pixmap(matrix=matrix, alpha=False)
            arr = np_mod.frombuffer(pix.samples, dtype=np_mod.uint8).reshape(
                pix.height, pix.width, pix.n
            )
            if pix.n == 3:
                image = cv2_mod.cvtColor(arr, cv2_mod.COLOR_RGB2BGR)
            elif pix.n == 1:
                image = cv2_mod.cvtColor(arr, cv2_mod.COLOR_GRAY2BGR)
            else:
                image = arr

            image = _downscale_image(image, max_side, cv2_mod)
            text, conf = _run_ocr_on_image(image)
            pages.append(
                OCRPage(
                    page=idx + 1,
                    text=text,
                    confidence=conf,
                    used_ocr=True,
                )
            )
    finally:
        doc.close()

    return pages


def _process_image(file_path: Path, max_side: int) -> list[OCRPage]:
    try:
        cv2_mod = importlib.import_module("cv2")
    except Exception as exc:
        raise OCRError(f"OpenCV (cv2) is required for image OCR: {type(exc).__name__}") from exc

    image = cv2_mod.imread(str(file_path))
    if image is None:
        raise OCRError(f"Could not decode image file: {file_path.name}")

    image = _downscale_image(image, max_side, cv2_mod)
    text, conf = _run_ocr_on_image(image)
    return [OCRPage(page=1, text=text, confidence=conf, used_ocr=True)]


def ocr_file(path: str, prefer_text_layer: bool = True) -> OCRResult:
    """Extract text and confidence metrics from a PDF or image file."""
    start = time.monotonic()
    file_path = Path(path)

    if not file_path.is_file():
        raise OCRError(f"File does not exist: {file_path.name}")

    ext = file_path.suffix.lower()
    if ext not in _SUPPORTED_EXTENSIONS:
        raise OCRError(f"Unsupported file extension: {ext or '(none)'}")

    max_pages = _env_int("OCR_MAX_PAGES", _DEFAULT_MAX_PAGES)
    min_text_chars = _env_int("OCR_MIN_TEXT_CHARS", _DEFAULT_MIN_TEXT_CHARS)
    render_dpi = _env_int("OCR_RENDER_DPI", _DEFAULT_RENDER_DPI)
    max_side = _env_int("OCR_MAX_SIDE", _DEFAULT_MAX_SIDE)
    low_conf_threshold = _env_float("OCR_LOW_CONF_THRESHOLD", _DEFAULT_LOW_CONF_THRESHOLD)

    if ext == ".pdf":
        pages = _process_pdf(
            file_path=file_path,
            prefer_text_layer=prefer_text_layer,
            max_pages=max_pages,
            min_text_chars=min_text_chars,
            render_dpi=render_dpi,
            max_side=max_side,
        )
    else:
        pages = _process_image(file_path=file_path, max_side=max_side)

    full_text = "\n\n".join(p.text for p in pages if p.text).strip()

    ocr_confidences = [
        p.confidence for p in pages if p.used_ocr and p.confidence is not None
    ]
    avg_confidence: float | None = (
        sum(ocr_confidences) / len(ocr_confidences) if ocr_confidences else None
    )
    low_confidence = (
        (avg_confidence is not None and avg_confidence < low_conf_threshold)
        or not full_text
    )

    elapsed = time.monotonic() - start
    logger.info(
        "OCR finished pages=%d ocr_pages=%d elapsed_s=%.3f",
        len(pages),
        len(ocr_confidences),
        elapsed,
    )

    return OCRResult(
        pages=pages,
        full_text=full_text,
        avg_confidence=avg_confidence,
        low_confidence=low_confidence,
    )

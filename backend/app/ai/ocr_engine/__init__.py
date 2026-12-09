"""Real PaddleOCR + PyMuPDF + regex extraction helpers."""
from app.ai.ocr_engine.engine import OCRError, OCRPage, OCRResult, ocr_file, warmup
from app.ai.ocr_engine.fields import extract_fields, validate_fields

__all__ = [
    "OCRError",
    "OCRPage",
    "OCRResult",
    "extract_fields",
    "ocr_file",
    "validate_fields",
    "warmup",
]

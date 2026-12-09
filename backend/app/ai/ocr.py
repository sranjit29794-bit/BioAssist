"""Document OCR, document-type classification, and mandatory-field validation seam for BioAssist AI.

Supports OCR_BACKEND=stub|real via app.config.get_settings().
Signature of validate_document() and MANDATORY_FIELDS are FIXED.
"""
import hashlib
import importlib
import logging
from pathlib import Path
import re

from app.ai.ocr_engine.fields import _PATTERNS, extract_fields, validate_fields
from app.config import get_settings

logger = logging.getLogger("bioassist.ocr")

MANDATORY_FIELDS: dict[str, list[str]] = {
    "GST Certificate": ["company_name", "gstin", "registration_date", "address"],
    "Trade License": ["company_name", "license_number", "issue_date", "valid_until"],
    "KYC Form": ["company_name", "pan_number", "authorized_signatory", "address"],
    "Agreement": ["company_name", "agreement_date", "signatory_name", "signature"],
}

_SYNTHETIC_VALUES: dict[str, str] = {
    "company_name": "Medisys West Diagnostics Pvt Ltd",
    "gstin": "27AABCM1234F1Z5",
    "registration_date": "2024-04-12",
    "address": "Plot 14, Hinjawadi Phase 2, Pune 411057",
    "license_number": "PMC/TL/2026/4482",
    "issue_date": "2026-01-15",
    "valid_until": "2027-03-31",
    "pan_number": "AABCM1234F",
    "authorized_signatory": "Ananya Rao",
    "agreement_date": "2026-11-18",
    "signatory_name": "Ananya Rao",
    "signature": "Verified digital signature",
}

_DOC_TYPE_RULES: dict[str, tuple[tuple[str, int], ...]] = {
    "GST Certificate": (
        ("goods and services tax", 4),
        ("gst certificate", 4),
        ("gst registration", 3),
        ("gstin/uin", 3),
        ("gstin", 3),
        ("gst no", 2),
        ("registration date", 1),
    ),
    "Trade License": (
        ("trade license", 4),
        ("trade licence", 4),
        ("licence number", 3),
        ("license number", 3),
        ("municipal corporation", 2),
        ("valid until", 1),
    ),
    "KYC Form": (
        ("know your customer", 4),
        ("kyc form", 4),
        ("kyc", 3),
        ("permanent account number", 3),
        ("pan number", 2),
        ("pan card", 2),
        ("authorised signatory", 1),
        ("authorized signatory", 1),
    ),
    "Agreement": (
        ("distributor agreement", 4),
        ("hereinafter", 3),
        ("agreement", 2),
        ("agreement date", 2),
        ("signatory name", 2),
        ("signatory", 1),
    ),
}


def classify_document_type(text: str) -> str | None:
    """Keyword-based document type classifier returning a confident doc_type or None."""
    lowered = " ".join((text or "").lower().split())
    if not lowered:
        return None

    scores: dict[str, int] = {}
    for dtype, weighted_terms in _DOC_TYPE_RULES.items():
        score = 0
        for term, weight in weighted_terms:
            if re.search(rf"(?<![a-z0-9]){re.escape(term)}(?![a-z0-9])", lowered):
                score += weight
        scores[dtype] = score

    ranked = sorted(scores.items(), key=lambda item: item[1], reverse=True)
    top_type, top_score = ranked[0]
    runner_up_score = ranked[1][1] if len(ranked) > 1 else 0

    if top_score >= 3 and top_score > runner_up_score:
        return top_type
    return None


def _extract_optional_text(file_path: str) -> str:
    """Attempt lightweight text extraction via PyMuPDF for stub fallback."""
    path = Path(file_path)
    if path.suffix.lower() != ".pdf":
        return ""
    try:
        fitz = importlib.import_module("fitz")
        with fitz.open(str(path)) as doc:
            return "\n".join(page.get_text("text") for page in doc)
    except Exception:
        return ""


def _validate_stub(file_path: str, doc_type: str, required: list[str]) -> dict:
    """Deterministic stub used when OCR_BACKEND=stub."""
    text = _extract_optional_text(file_path)
    detected_type = classify_document_type(text) if text else None
    if detected_type and detected_type != doc_type:
        return {
            "extracted": {field: None for field in required},
            "missing_fields": list(required),
            "status": "rejected",
            "reason": "wrong_document",
            "detected_type": detected_type,
            "message": f"This looks like a {detected_type}, not a {doc_type}.",
            "warnings": [],
        }

    file_name = Path(file_path).name.lower()
    extracted: dict[str, str | None] = {}

    if "incomplete" in file_name:
        cutoff = max(1, len(required) - 2)
        for idx, field in enumerate(required):
            extracted[field] = _SYNTHETIC_VALUES[field] if idx < cutoff else None
    elif "complete" in file_name:
        for field in required:
            extracted[field] = _SYNTHETIC_VALUES[field]
    else:
        digest = hashlib.sha256(file_name.encode("utf-8")).digest()
        missing_count = 1 + (digest[0] % 2)
        missing_start = digest[1] % len(required)
        missing_indices = {(missing_start + offset) % len(required) for offset in range(missing_count)}

        for idx, field in enumerate(required):
            match = _PATTERNS[field].search(text) if text else None
            if match:
                extracted[field] = (match.group(1) if match.lastindex else match.group(0)).strip()
            elif idx in missing_indices:
                extracted[field] = None
            else:
                extracted[field] = _SYNTHETIC_VALUES[field]

    missing_fields = [field for field in required if not extracted.get(field)]
    status = "complete" if not missing_fields else "incomplete"
    return {
        "extracted": extracted,
        "missing_fields": missing_fields,
        "status": status,
        "reason": None if status == "complete" else "missing_fields",
        "detected_type": detected_type,
        "message": (
            "All required fields verified."
            if status == "complete"
            else f"Missing required fields: {', '.join(missing_fields)}."
        ),
    }


def validate_document(file_path: str, doc_type: str) -> dict:
    """Extract mandatory fields from a compliance document, verify doc type, and report completeness.

    Contract (FIXED seam):
        Returns {
            "extracted": {field_name: value_or_None, ...},
            "missing_fields": [missing_field_name, ...],
            "status": "complete" | "incomplete" | "rejected",
            "detected_type": str | None,
            "reason": None | "missing_fields" | "wrong_document" | "unreadable",
            "message": str,
        }
    """
    required = MANDATORY_FIELDS.get(doc_type)
    if not required:
        raise ValueError(f"Unsupported doc_type: {doc_type}")

    if get_settings().OCR_BACKEND.strip().lower() != "real":
        return _validate_stub(file_path, doc_type, required)

    try:
        from app.ai.ocr_engine import engine as ocr_engine

        ocr_result = ocr_engine.ocr_file(file_path)
    except Exception as exc:
        logger.warning("Real OCR extraction failed: %s", type(exc).__name__)
        return {
            "extracted": {field: None for field in required},
            "missing_fields": list(required),
            "status": "incomplete",
            "reason": "unreadable",
            "detected_type": None,
            "message": "Could not read text from this file. Please upload a clearer PDF, PNG, or JPG.",
            "error": f"Document extraction failed ({type(exc).__name__}).",
        }

    text = (ocr_result.full_text or "").strip()
    if not text:
        return {
            "extracted": {field: None for field in required},
            "missing_fields": list(required),
            "status": "incomplete",
            "reason": "unreadable",
            "detected_type": None,
            "message": "No readable text was found in this document.",
            "warnings": [],
        }

    detected_type = classify_document_type(text)
    if detected_type is not None and detected_type != doc_type:
        return {
            "extracted": {field: None for field in required},
            "missing_fields": list(required),
            "status": "rejected",
            "reason": "wrong_document",
            "detected_type": detected_type,
            "message": f"This looks like a {detected_type}, not a {doc_type}.",
            "warnings": [],
        }

    raw_extracted = extract_fields(text, required)
    validated, warnings = validate_fields(raw_extracted)
    missing_fields = [field for field in required if not validated.get(field)]
    status = "complete" if not missing_fields else "incomplete"
    return {
        "extracted": validated,
        "missing_fields": missing_fields,
        "status": status,
        "reason": None if status == "complete" else "missing_fields",
        "detected_type": detected_type,
        "message": (
            "All required fields verified."
            if status == "complete"
            else "Required fields are missing. Please upload a corrected document."
        ),
        "warnings": warnings,
    }

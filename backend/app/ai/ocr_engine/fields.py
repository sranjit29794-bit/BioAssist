"""Pure regex/label extraction and validation for compliance document fields."""

from __future__ import annotations

from datetime import date, datetime
import re

_PATTERNS: dict[str, re.Pattern[str]] = {
    "gstin": re.compile(r"\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b"),
    "pan_number": re.compile(r"\b[A-Z]{5}\d{4}[A-Z]\b"),
    "license_number": re.compile(r"(?:Trade\s*)?(?:License|Licence)\s*(?:No|Number|No\.)?[:#-]+\s*([A-Z0-9/-]{5,30})", re.I),
    "company_name": re.compile(r"(?:Company|Legal|Entity|Business|Registered)\s*Name[:#-]+\s*([A-Za-z0-9 .,&-]{3,80})", re.I),
    "address": re.compile(r"(?:Registered\s*(?:Office\s*)?|Premises\s*|Office\s*|Billing\s*)?Address[:#-]+\s*([A-Za-z0-9 .,#/-]{6,120})", re.I),
    "registration_date": re.compile(r"(?:Registration\s*Date|Date\s*of\s*Registration|Registered\s*On)[:#-]+\s*([0-9A-Za-z .,/-]{4,30})", re.I),
    "issue_date": re.compile(r"(?:Issue\s*Date|Date\s*of\s*Issue|Issued\s*On)[:#-]+\s*([0-9A-Za-z .,/-]{4,30})", re.I),
    "valid_until": re.compile(r"(?:Valid\s*Until|Valid\s*Till|Valid\s*Upto|Expiry\s*Date|Expiration\s*Date)[:#-]+\s*([0-9A-Za-z .,/-]{4,30})", re.I),
    "authorized_signatory": re.compile(r"(?:Name\s*of\s*)?(?:Authorized|Authorised)\s*Signatory[:#-]+\s*([A-Za-z .'-]{3,60})", re.I),
    "agreement_date": re.compile(r"(?:Agreement\s*Date|Date\s*of\s*Agreement|Effective\s*Date)[:#-]+\s*([0-9A-Za-z .,/-]{4,30})", re.I),
    "signatory_name": re.compile(r"(?:Signatory\s*Name|Signed\s*By)[:#-]+\s*([A-Za-z .'-]{3,60})", re.I),
    "signature": re.compile(r"Signature[:#-]+\s*([A-Za-z0-9 ._-]{3,60})", re.I),
}

_LABEL_ALIASES: dict[str, tuple[str, ...]] = {
    "company_name": (
        "company name",
        "legal name",
        "entity name",
        "business name",
        "registered name",
        "name of company",
        "trade name",
    ),
    "gstin": (
        "gstin/uin",
        "gstin / uin",
        "gstin no",
        "gstin",
        "gst no",
        "gst number",
        "gst registration no",
    ),
    "registration_date": ("registration date", "date of registration", "registered on"),
    "address": (
        "registered office address",
        "registered address",
        "premises address",
        "office address",
        "billing address",
        "address",
    ),
    "license_number": (
        "trade license number",
        "trade licence number",
        "trade license no",
        "trade licence no",
        "license number",
        "licence number",
        "license no",
        "licence no",
    ),
    "issue_date": ("issue date", "date of issue", "issued on"),
    "valid_until": ("valid until", "valid till", "valid upto", "expiry date", "expiration date"),
    "pan_number": (
        "pan card number",
        "pan card no",
        "permanent account number",
        "pan number",
        "pan no",
        "pan",
    ),
    "authorized_signatory": (
        "name of authorised signatory",
        "name of authorized signatory",
        "authorized signatory",
        "authorised signatory",
    ),
    "agreement_date": ("agreement date", "date of agreement", "effective date"),
    "signatory_name": ("signatory name", "signed by"),
    "signature": ("signature",),
}

_ALL_LABEL_RE = re.compile(
    r"^(?:"
    + "|".join(
        re.escape(alias).replace(r"\ ", r"\s+")
        for aliases in _LABEL_ALIASES.values()
        for alias in aliases
    )
    + r")(?:\s*[:\-]|\s*$)",
    re.I,
)

DATE_FIELDS = {"registration_date", "issue_date", "valid_until", "agreement_date"}
TEXT_FIELDS = {
    "company_name",
    "address",
    "license_number",
    "authorized_signatory",
    "signatory_name",
    "signature",
}

_GSTIN_STRICT_RE = re.compile(r"^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$")
_PAN_STRICT_RE = re.compile(r"^[A-Z]{5}\d{4}[A-Z]$")

_DATE_FORMATS = (
    "%Y-%m-%d",
    "%d/%m/%Y",
    "%d-%m-%Y",
    "%d.%m.%Y",
    "%d %b %Y",
    "%d %B %Y",
    "%d-%b-%Y",
    "%d-%B-%Y",
    "%d %b, %Y",
    "%d %B, %Y",
)

_DATE_SPAN_RE = re.compile(
    r"\b(?:\d{4}-\d{1,2}-\d{1,2}"
    r"|\d{1,2}[/.\-]\d{1,2}[/.\-]\d{4}"
    r"|\d{1,2}(?:\s+|-)[A-Za-z]{3,9},?(?:\s+|-)\d{4})\b"
)

_TO_DIGIT = {"O": "0", "I": "1"}
_TO_LETTER = {"0": "O", "1": "I"}
_MISSING_PLACEHOLDER_RE = re.compile(
    r"^(?:missing|n/?a|none|nil|null|pending|not\s+(?:applicable|available|provided|specified)|tbd|[-_.]+)$",
    re.I,
)


def _collapse_ws(value: str) -> str:
    return " ".join(value.split())


def _fix_gstin_ocr(raw: str) -> str | None:
    cleaned = re.sub(r"\s+", "", raw).upper()
    if len(cleaned) != 15:
        return None
    chars = list(cleaned)
    for idx in (0, 1, 7, 8, 9, 10):
        chars[idx] = _TO_DIGIT.get(chars[idx], chars[idx])
    for idx in (2, 3, 4, 5, 6, 11):
        chars[idx] = _TO_LETTER.get(chars[idx], chars[idx])
    candidate = "".join(chars)
    if not _GSTIN_STRICT_RE.match(candidate):
        return None
    state_code = int(candidate[:2])
    if not (1 <= state_code <= 38):
        return None
    return candidate


def _fix_pan_ocr(raw: str) -> str | None:
    cleaned = re.sub(r"\s+", "", raw).upper()
    if len(cleaned) != 10:
        return None
    chars = list(cleaned)
    for idx in (0, 1, 2, 3, 4, 9):
        chars[idx] = _TO_LETTER.get(chars[idx], chars[idx])
    for idx in (5, 6, 7, 8):
        chars[idx] = _TO_DIGIT.get(chars[idx], chars[idx])
    candidate = "".join(chars)
    if not _PAN_STRICT_RE.match(candidate):
        return None
    return candidate


def _find_id_in_text(text: str, target_len: int, fixer) -> str | None:
    tokens = re.findall(r"[A-Za-z0-9]+", text)
    for start in range(len(tokens)):
        acc = ""
        for end in range(start, len(tokens)):
            acc += tokens[end]
            if len(acc) == target_len:
                fixed = fixer(acc)
                if fixed:
                    return fixed
                break
            if len(acc) > target_len:
                break
    return None


def _extract_by_label_line(text: str, field: str) -> str | None:
    aliases = _LABEL_ALIASES.get(field)
    if not aliases:
        return None
    label_pattern = "|".join(re.escape(a).replace(r"\ ", r"\s+") for a in aliases)
    line_re = re.compile(rf"^(?:{label_pattern})(?:\.?\s*[:\-]+\s*(.*)|\.?\s+(.*))?$", re.I)

    lines = [ln.strip() for ln in text.splitlines()]
    for idx, line in enumerate(lines):
        if not line:
            continue
        match = line_re.match(line)
        if not match:
            continue
        inline_val = (match.group(1) if match.group(1) is not None else match.group(2) or "").strip()
        if inline_val:
            return inline_val
        for next_line in lines[idx + 1 :]:
            if not next_line:
                continue
            if _ALL_LABEL_RE.match(next_line):
                break
            return next_line
    return None


def parse_date(raw: str) -> date | None:
    """Parse supported day-first or ISO date strings using datetime.strptime only."""
    cleaned = _collapse_ws(raw).strip(" ,;.")
    if not cleaned:
        return None
    for fmt in _DATE_FORMATS:
        try:
            return datetime.strptime(cleaned, fmt).date()
        except ValueError:
            continue
    return None


def extract_dates_from_text(text: str) -> set[date]:
    """Extract all valid calendar dates found anywhere in OCR text."""
    found: set[date] = set()
    for match in _DATE_SPAN_RE.finditer(text):
        parsed = parse_date(match.group(0))
        if parsed is not None:
            found.add(parsed)
    return found


def extract_fields(text: str, required: list[str] | tuple[str, ...]) -> dict[str, str | None]:
    """Extract mandatory fields from OCR text using regexes, line labels, and ID scanners."""
    extracted: dict[str, str | None] = {}
    for field in required:
        if field == "gstin":
            by_label = _extract_by_label_line(text, "gstin")
            val = _fix_gstin_ocr(by_label) if by_label else None
            if not val:
                val = _find_id_in_text(text, 15, _fix_gstin_ocr)
            extracted[field] = val
            continue

        if field == "pan_number":
            by_label = _extract_by_label_line(text, "pan_number")
            val = _fix_pan_ocr(by_label) if by_label else None
            if not val:
                val = _find_id_in_text(text, 10, _fix_pan_ocr)
            extracted[field] = val
            continue

        if field == "signature":
            pattern = _PATTERNS.get("signature")
            match = pattern.search(text) if pattern else None
            extracted[field] = (match.group(1) if match and match.lastindex else match.group(0)).strip() if match else None
            continue

        val = _extract_by_label_line(text, field)
        if not val:
            pattern = _PATTERNS.get(field)
            match = pattern.search(text) if pattern else None
            if match:
                raw_match = (match.group(1) if match.lastindex else match.group(0)).strip()
                if raw_match and not _ALL_LABEL_RE.match(raw_match):
                    val = raw_match
        extracted[field] = val.strip() if val and val.strip() else None

    return extracted


def validate_fields(values: dict[str, str | None]) -> tuple[dict[str, str | None], list[str]]:
    """Validate and normalize extracted field values; return (validated, warnings)."""
    validated: dict[str, str | None] = {}
    warnings: list[str] = []

    for field, raw_val in values.items():
        if raw_val is None or not str(raw_val).strip():
            validated[field] = None
            continue

        raw_str = str(raw_val)

        if field == "gstin":
            cand = re.sub(r"\s+", "", raw_str).upper()
            if _GSTIN_STRICT_RE.match(cand) and 1 <= int(cand[:2]) <= 38:
                validated[field] = cand
            else:
                validated[field] = None
            continue

        if field == "pan_number":
            cand = re.sub(r"\s+", "", raw_str).upper()
            validated[field] = cand if _PAN_STRICT_RE.match(cand) else None
            continue

        if field in DATE_FIELDS:
            parsed = parse_date(raw_str)
            if parsed is None:
                validated[field] = None
            else:
                validated[field] = parsed.isoformat()
                if field == "valid_until" and parsed < date.today():
                    warnings.append("valid_until is in the past")
            continue

        cleaned = _collapse_ws(raw_str)
        if _MISSING_PLACEHOLDER_RE.match(cleaned) or cleaned.lower().endswith(" missing"):
            validated[field] = None
            continue
        validated[field] = cleaned if len(cleaned) >= 3 else None

    return validated, warnings

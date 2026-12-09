from pathlib import Path

import fitz
from fastapi.testclient import TestClient
import pytest

from app.ai import ocr
from app.ai.ocr_engine import fields as ocr_fields
from app.config import get_settings


def _login(client: TestClient, email: str, password: str) -> str:
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return res.json()["token"]


def _headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _pdf_bytes(lines: list[str]) -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((72, 72), "\n".join(lines), fontsize=10)
    data = doc.tobytes()
    doc.close()
    return data


def test_ocr_label_variants_placeholders_and_classify_document_type():
    # Label variants & placeholders ("N/A", "Not provided", "Pending", "-")
    gst_text = (
        "Goods and Services Tax Registration Certificate\n"
        "Legal Name: Medisys West Diagnostics Pvt Ltd\n"
        "GSTIN/UIN: 27AABCM1234F1Z5\n"
        "Date of Registration: 12-04-2024\n"
        "Registered Office Address: Not provided\n"
    )
    assert ocr.classify_document_type(gst_text) == "GST Certificate"
    raw = ocr_fields.extract_fields(gst_text, ocr.MANDATORY_FIELDS["GST Certificate"])
    val, _ = ocr_fields.validate_fields(raw)
    assert val["company_name"] == "Medisys West Diagnostics Pvt Ltd"
    assert val["gstin"] == "27AABCM1234F1Z5"
    assert val["registration_date"] == "2024-04-12"
    assert val["address"] is None

    kyc_text = (
        "DISTRIBUTOR KYC FORM\n"
        "Entity Name: NovaMed Systems\n"
        "PAN No: AABCM1234F\n"
        "Name of Authorised Signatory: Pending\n"
        "Office Address: -\n"
    )
    assert ocr.classify_document_type(kyc_text) == "KYC Form"
    raw_kyc = ocr_fields.extract_fields(kyc_text, ocr.MANDATORY_FIELDS["KYC Form"])
    val_kyc, _ = ocr_fields.validate_fields(raw_kyc)
    assert val_kyc["pan_number"] == "AABCM1234F"
    assert val_kyc["authorized_signatory"] is None
    assert val_kyc["address"] is None

    tl_text = "Trade License Certificate\nTrade Licence No: PMC/TL/2026/4482\nIssue Date: N/A"
    assert ocr.classify_document_type(tl_text) == "Trade License"

    agr_text = "DISTRIBUTOR AGREEMENT\nHereinafter referred to as Distributor.\nSignatory Name: Ananya Rao"
    assert ocr.classify_document_type(agr_text) == "Agreement"


def test_onboarding_end_to_end_doc_linking_reopen_isolation_and_guards(
    client: TestClient,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    s = get_settings()
    monkeypatch.setattr(s, "OCR_BACKEND", "real")
    monkeypatch.setattr(s, "UPLOAD_DIR", str(tmp_path / "uploads"))

    admin_headers = _headers(_login(client, "admin@demo.com", "demo1234"))
    kaveri_headers = _headers(_login(client, "kaveri@demo.com", "demo1234"))

    # Create a clean distributor (fresh_user@demo.com) and finish forced password change
    created = client.post(
        "/api/admin/distributors",
        json={"name": "Clean Link Dist", "email": "cleanlink@demo.com", "company": "Link Labs"},
        headers=admin_headers,
    ).json()
    temp_pw = created["temporary_password"]
    temp_token = _login(client, "cleanlink@demo.com", temp_pw)

    # Forced password change guard applies to documents and onboarding routes
    for method, url in (
        ("GET", "/api/onboarding/checklist"),
        ("GET", "/api/documents"),
    ):
        g = client.request(method, url, headers=_headers(temp_token))
        assert g.status_code == 403
        assert g.json()["detail"] == "password_change_required"

    changed = client.post(
        "/api/auth/change-password",
        json={"current_password": temp_pw, "new_password": "CleanPassword1"},
        headers=_headers(temp_token),
    )
    assert changed.status_code == 200
    user_headers = _headers(changed.json()["token"])

    # Initial state: 0%
    cl = client.get("/api/onboarding/checklist", headers=user_headers).json()
    assert cl["progress_percent"] == 0
    steps = {step["title"]: step for step in cl["steps"]}
    assert [d["doc_type"] for d in steps["Company details"]["required_docs"]] == ["GST Certificate", "Trade License"]
    assert all(d["state"] == "missing" for d in steps["Company details"]["required_docs"])

    # PUT on a document-backed step returns 409
    r409 = client.put(
        f"/api/onboarding/steps/{steps['Company details']['id']}",
        json={"status": "done"},
        headers=user_headers,
    )
    assert r409.status_code == 409
    assert "automatically" in r409.json()["detail"].lower()

    # 1. Incomplete GST -> status="incomplete", reason="missing_fields", step remains open
    gst_inc_pdf = _pdf_bytes([
        "Goods and Services Tax Certificate",
        "Company Name: Link Labs Pvt Ltd",
        "GST No: N/A",
        "Registration Date: Pending",
        "Address: Plot 14, Pune",
    ])
    up_inc = client.post(
        "/api/documents/upload",
        data={"doc_type": "GST Certificate"},
        files={"file": ("gst_inc.pdf", gst_inc_pdf, "application/pdf")},
        headers=user_headers,
    )
    assert up_inc.status_code == 201, up_inc.text
    b_inc = up_inc.json()
    assert b_inc["status"] == "incomplete"
    assert b_inc["reason"] == "missing_fields"
    assert set(b_inc["missing_fields"]) == {"gstin", "registration_date"}
    assert b_inc["onboarding"]["progress_percent"] == 0

    # Checklist shows GST Certificate in "rejected" state cleanly
    cl = client.get("/api/onboarding/checklist", headers=user_headers).json()
    gst_item = next(d for d in cl["steps"][0]["required_docs"] if d["doc_type"] == "GST Certificate")
    assert gst_item["state"] == "rejected"

    # 2. Upload Complete GST + Complete Trade License -> Company details becomes "done" (20%)
    gst_ok_pdf = _pdf_bytes([
        "Goods and Services Tax Registration Certificate",
        "Legal Name: Link Labs Pvt Ltd",
        "GSTIN/UIN: 27AABCM1234F1Z5",
        "Registration Date: 2024-04-12",
        "Registered Address: Plot 14, Hinjawadi Phase 2, Pune",
    ])
    tl_ok_pdf = _pdf_bytes([
        "Trade License Certificate",
        "Company Name: Link Labs Pvt Ltd",
        "Trade Licence Number: PMC/TL/2026/4482",
        "Issue Date: 2026-01-15",
        "Valid Until: 2027-03-31",
    ])
    assert client.post(
        "/api/documents/upload",
        data={"doc_type": "GST Certificate"},
        files={"file": ("gst_ok.pdf", gst_ok_pdf, "application/pdf")},
        headers=user_headers,
    ).json()["status"] == "complete"
    up_tl = client.post(
        "/api/documents/upload",
        data={"doc_type": "Trade License"},
        files={"file": ("tl_ok.pdf", tl_ok_pdf, "application/pdf")},
        headers=user_headers,
    ).json()
    assert up_tl["status"] == "complete"
    assert up_tl["onboarding"]["progress_percent"] == 20
    assert "Company details" in up_tl["onboarding"]["completed_steps"]

    # 3. Wrong document: upload Trade License PDF under KYC Form -> rejected with reason="wrong_document"
    up_wrong = client.post(
        "/api/documents/upload",
        data={"doc_type": "KYC Form"},
        files={"file": ("wrong.pdf", tl_ok_pdf, "application/pdf")},
        headers=user_headers,
    )
    assert up_wrong.status_code == 201
    bw = up_wrong.json()
    assert bw["status"] == "rejected"
    assert bw["reason"] == "wrong_document"
    assert "trade license" in (bw["message"] or "").lower()
    assert bw["onboarding"]["progress_percent"] == 20

    # 4. Complete KYC Form, Complete Agreement, Manual Training -> Approval auto-completes to 100%
    kyc_ok_pdf = _pdf_bytes([
        "Distributor KYC Form",
        "Company Name: Link Labs Pvt Ltd",
        "PAN Number: AABCM1234F",
        "Name of Authorised Signatory: Ananya Rao",
        "Address: Plot 14, Pune 411057",
    ])
    agr_ok_pdf = _pdf_bytes([
        "Distributor Agreement",
        "Hereinafter referred to as Authorized Distributor.",
        "Company Name: Link Labs Pvt Ltd",
        "Agreement Date: 2026-11-18",
        "Signatory Name: Ananya Rao",
        "Signature: Signed electronically on 2026-11-18",
    ])
    assert client.post(
        "/api/documents/upload",
        data={"doc_type": "KYC Form"},
        files={"file": ("kyc_ok.pdf", kyc_ok_pdf, "application/pdf")},
        headers=user_headers,
    ).json()["status"] == "complete"
    assert client.post(
        "/api/documents/upload",
        data={"doc_type": "Agreement"},
        files={"file": ("agr_ok.pdf", agr_ok_pdf, "application/pdf")},
        headers=user_headers,
    ).json()["status"] == "complete"

    # Complete Training manually -> Approval auto-completes (80% -> 100%)
    tr_res = client.put(
        f"/api/onboarding/steps/{steps['Training']['id']}",
        json={"status": "done"},
        headers=user_headers,
    )
    assert tr_res.status_code == 200
    assert tr_res.json()["progress_percent"] == 100
    assert tr_res.json()["next_step"] is None
    assert all(st["status"] == "done" for st in tr_res.json()["steps"])

    # Admin distributors list reflects 100% and another user (kaveri) is unaffected
    dists = client.get("/api/admin/distributors", headers=admin_headers).json()["items"]
    clean_row = next(r for r in dists if r["email"] == "cleanlink@demo.com")
    kaveri_row = next(r for r in dists if r["email"] == "kaveri@demo.com")
    assert clean_row["onboarding_percent"] == 100
    assert kaveri_row["onboarding_percent"] < 100

    # 5. Later incomplete/rejected upload of GST reopens Company details AND Approval!
    reopen_up = client.post(
        "/api/documents/upload",
        data={"doc_type": "GST Certificate"},
        files={"file": ("gst_bad_later.pdf", gst_inc_pdf, "application/pdf")},
        headers=user_headers,
    )
    assert reopen_up.status_code == 201
    assert reopen_up.json()["onboarding"]["progress_percent"] == 60
    cl_after = client.get("/api/onboarding/checklist", headers=user_headers).json()
    by_title = {s["title"]: s["status"] for s in cl_after["steps"]}
    assert by_title["Company details"] == "in_progress"
    assert by_title["Approval"] == "not_started"
    assert by_title["KYC documents"] == "done"
    assert by_title["Agreement"] == "done"
    assert by_title["Training"] == "done"

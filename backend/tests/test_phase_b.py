from io import BytesIO
from pathlib import Path

from fastapi.testclient import TestClient
import pytest
from sqlalchemy.orm import Session

from app.models.chat import Conversation, Message
from app.models.knowledge import KnowledgeDocument
from app.models.product import Product
from app.models.ticket import Ticket, TicketUpdate
from app.models.user import User


def _login(client: TestClient, email: str, password: str) -> str:
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return res.json()["token"]


def _headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_must_change_password_blocks_phase_b_routes(client: TestClient) -> None:
    token = _login(client, "newdistributor@demo.com", "temp1234")
    headers = _headers(token)

    for path in (
        "/api/products",
        "/api/tickets",
        "/api/onboarding",
        "/api/onboarding/checklist",
        "/api/distributor/overview",
    ):
        res = client.get(path, headers=headers)
        assert res.status_code == 403
        assert res.json()["detail"] == "password_change_required"


def test_distributor_gets_403_on_phase_b_admin_routes(client: TestClient) -> None:
    dist_headers = _headers(_login(client, "distributor@demo.com", "demo1234"))

    assert client.post("/api/admin/products", json={"name": "X", "category": "Y", "description": "Z"}, headers=dist_headers).status_code == 403
    assert client.post("/api/products", json={"name": "X", "category": "Y", "description": "Z"}, headers=dist_headers).status_code == 403
    assert client.put("/api/admin/products/fake", json={"name": "X"}, headers=dist_headers).status_code == 403
    assert client.delete("/api/admin/products/fake", headers=dist_headers).status_code == 403
    assert client.get("/api/admin/tickets", headers=dist_headers).status_code == 403
    assert client.get("/api/admin/tickets/TKT-0001", headers=dist_headers).status_code == 403
    assert client.put("/api/admin/tickets/TKT-0001", json={"status": "resolved"}, headers=dist_headers).status_code == 403
    assert client.patch("/api/tickets/TKT-0001", json={"status": "resolved"}, headers=dist_headers).status_code == 403
    assert client.post("/api/tickets/TKT-0001/replies", json={"body": "Hi"}, headers=dist_headers).status_code == 403
    assert client.get("/api/admin/team", headers=dist_headers).status_code == 403
    assert client.get("/api/admin/overview", headers=dist_headers).status_code == 403
    assert client.get("/api/admin/analytics", headers=dist_headers).status_code == 403


def test_products_catalog_filters_and_delete_protection(client: TestClient, db_session: Session) -> None:
    dist_headers = _headers(_login(client, "distributor@demo.com", "demo1234"))
    admin_headers = _headers(_login(client, "admin@demo.com", "demo1234"))

    res_list = client.get("/api/products", headers=dist_headers)
    assert res_list.status_code == 200
    body = res_list.json()
    assert body["total"] == 4
    assert all(item["is_fictional"] is True for item in body["items"])

    res_search = client.get("/api/products?q=NovaScan&category=Imaging", headers=dist_headers)
    assert res_search.status_code == 200
    assert res_search.json()["total"] == 1
    product_id = res_search.json()["items"][0]["id"]

    res_detail = client.get(f"/api/products/{product_id}", headers=dist_headers)
    assert res_detail.status_code == 200
    assert res_detail.json()["sku"] == "NS-XR200"
    assert isinstance(res_detail.json()["manuals"], list)

    # Referenced by seeded ticket -> 409 Conflict on delete
    res_conflict = client.delete(f"/api/admin/products/{product_id}", headers=admin_headers)
    assert res_conflict.status_code == 409

    # Create standalone inactive product -> hidden from distributor, editable & deletable by admin
    created = client.post(
        "/api/admin/products",
        json={
            "sku": "TMP-100",
            "name": "Temp Analyzer",
            "category": "Molecular",
            "status": "inactive",
            "description": "Temporary catalog entry",
            "specs": [{"label": "Throughput", "value": "10/hr"}],
            "is_fictional": True,
        },
        headers=admin_headers,
    )
    assert created.status_code == 201
    new_pid = created.json()["id"]

    assert client.get(f"/api/products/{new_pid}", headers=dist_headers).status_code == 404
    assert client.get(f"/api/products/{new_pid}", headers=admin_headers).status_code == 200

    # Manual reference also triggers 409
    manual = KnowledgeDocument(
        product_id=new_pid,
        title="Service Manual",
        version="v1.0",
        file_path="uploads/manuals/dummy.pdf",
        status="indexed",
        chunk_count=5,
    )
    db_session.add(manual)
    db_session.commit()
    assert client.delete(f"/api/admin/products/{new_pid}", headers=admin_headers).status_code == 409

    db_session.delete(manual)
    db_session.commit()
    assert client.delete(f"/api/admin/products/{new_pid}", headers=admin_headers).status_code == 200


def test_tickets_ownership_sequential_numbers_transitions_and_files(
    client: TestClient,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr("app.storage.settings.UPLOAD_DIR", str(tmp_path))

    dist_headers = _headers(_login(client, "distributor@demo.com", "demo1234"))
    kaveri_headers = _headers(_login(client, "kaveri@demo.com", "demo1234"))
    admin_headers = _headers(_login(client, "admin@demo.com", "demo1234"))

    # Distributor only sees own tickets (3 of 7 seeded)
    dist_list = client.get("/api/tickets", headers=dist_headers).json()
    assert dist_list["total"] == 3
    assert all(t["ticket_no"] in {"TKT-0001", "TKT-0002", "TKT-0003"} for t in dist_list["items"])

    # Accessing another distributor's ticket returns 404
    assert client.get("/api/tickets/TKT-0004", headers=dist_headers).status_code == 404

    # Multipart ticket upload rejects disallowed extensions (415) and >10 MB (413)
    bad_ext = client.post(
        "/api/tickets",
        data={"subject": "Bad file", "description": "Details", "priority": "medium", "category": "Other"},
        files={"files": ("payload.exe", b"MZ", "application/octet-stream")},
        headers=dist_headers,
    )
    assert bad_ext.status_code == 415

    too_big = client.post(
        "/api/tickets",
        data={"subject": "Huge file", "description": "Details", "priority": "medium", "category": "Other"},
        files={"files": ("big.pdf", b"0" * (10 * 1024 * 1024 + 10), "application/pdf")},
        headers=dist_headers,
    )
    assert too_big.status_code == 413

    # Valid multipart upload succeeds with sanitized filename & sequential TKT-0008
    created = client.post(
        "/api/tickets",
        data={"subject": "Calibration log attach", "description": "See attached log", "priority": "high", "category": "Calibration"},
        files={"files": ("../../cal log!!.pdf", b"%PDF-1.4 test", "application/pdf")},
        headers=dist_headers,
    )
    assert created.status_code == 201, created.text
    t8 = created.json()
    assert t8["ticket_no"] == "TKT-0008"
    assert len(t8["attachments"]) == 1
    file_url = t8["attachments"][0]["url"]
    assert file_url.startswith("/api/files/tickets/")
    assert ".." not in file_url

    # JSON ticket creation allocates TKT-0009
    created2 = client.post(
        "/api/tickets",
        json={"subject": "Follow up", "description": "JSON submit", "priority": "low", "category": "Other"},
        headers=dist_headers,
    )
    assert created2.status_code == 201
    assert created2.json()["ticket_no"] == "TKT-0009"

    # File download enforces ownership: owner=200, admin=200, other distributor=403
    assert client.get(file_url, headers=dist_headers).status_code == 200
    assert client.get(file_url, headers=admin_headers).status_code == 200
    assert client.get(file_url, headers=kaveri_headers).status_code == 403
    assert client.get(file_url).status_code == 401

    # Invalid transition open -> resolved returns 422
    bad_trans = client.put(
        "/api/admin/tickets/TKT-0008",
        json={"status": "resolved"},
        headers=admin_headers,
    )
    assert bad_trans.status_code == 422

    # Valid transition open -> in_progress -> resolved, then resolved -> in_progress
    step1 = client.put(
        "/api/admin/tickets/TKT-0008",
        json={"status": "in_progress", "assigned_to": "Nadia Vance", "reply": "Checking log now."},
        headers=admin_headers,
    )
    assert step1.status_code == 200
    assert step1.json()["status"] == "in_progress"
    assert step1.json()["resolved_at"] is None
    assert len(step1.json()["thread"]) == 1

    # Distributor adds comment
    comment = client.post(
        "/api/tickets/TKT-0008/comments",
        json={"body": "Uploaded fresh sensor trace too."},
        headers=dist_headers,
    )
    assert comment.status_code == 201

    # Invalid in_progress -> open returns 422
    assert (
        client.put("/api/admin/tickets/TKT-0008", json={"status": "open"}, headers=admin_headers).status_code
        == 422
    )

    # Resolve ticket -> resolved_at is populated
    step2 = client.put(
        "/api/admin/tickets/TKT-0008",
        json={"status": "resolved", "reply": "Replaced O-ring seal."},
        headers=admin_headers,
    )
    assert step2.status_code == 200
    assert step2.json()["status"] == "resolved"
    assert step2.json()["resolved_at"] is not None
    assert len(step2.json()["thread"]) == 3

    # Reopen resolved -> in_progress clears resolved_at
    reopened = client.put(
        "/api/admin/tickets/TKT-0008",
        json={"status": "in_progress"},
        headers=admin_headers,
    )
    assert reopened.status_code == 200
    assert reopened.json()["status"] == "in_progress"
    assert reopened.json()["resolved_at"] is None


def test_onboarding_math_and_lazy_creation(client: TestClient, db_session: Session) -> None:
    dist_headers = _headers(_login(client, "distributor@demo.com", "demo1234"))
    admin_headers = _headers(_login(client, "admin@demo.com", "demo1234"))

    # Create a brand new distributor with zero UserOnboarding rows and complete password change
    created = client.post(
        "/api/admin/distributors",
        json={"name": "Fresh Dist", "email": "fresh@demo.com", "company": "Fresh Co"},
        headers=admin_headers,
    ).json()
    temp_pw = created["temporary_password"]
    fresh_temp_token = _login(client, "fresh@demo.com", temp_pw)
    changed = client.post(
        "/api/auth/change-password",
        json={"current_password": temp_pw, "new_password": "FreshPassword1"},
        headers=_headers(fresh_temp_token),
    )
    fresh_headers = _headers(changed.json()["token"])

    # Lazy creation yields 0%
    zero = client.get("/api/onboarding/checklist", headers=fresh_headers).json()
    assert zero["percent_complete"] == 0
    assert zero["progress_percent"] == 0
    assert zero["steps"][0]["status"] == "in_progress"
    assert isinstance(zero["next_step"], dict)
    assert zero["next_step"]["id"] == zero["steps"][0]["id"]
    assert isinstance(zero["next_step"]["label"], str) and zero["next_step"]["label"]

    # Seeded distributor starts at 20% (Company details done via verified GST+Trade; KYC Form incomplete)
    initial = client.get("/api/onboarding", headers=dist_headers).json()
    assert initial["percent_complete"] == 20
    assert len(initial["steps"]) == 5
    valid_statuses = {"not_started", "in_progress", "done"}
    for step in initial["steps"]:
        assert {"id", "order", "label", "title", "description", "status", "required_docs"} <= set(step)
        assert isinstance(step["label"], str) and step["label"]
        assert isinstance(step["title"], str) and step["title"]
        assert step["status"] in valid_statuses
    assert initial["steps"][0]["status"] == "done"
    assert isinstance(initial["next_step"], dict)
    assert initial["next_step"]["id"] == initial["steps"][1]["id"]
    assert initial["next_step"]["label"] == initial["steps"][1]["label"]
    assert initial["next_step"]["status"] == "in_progress"

    # Manual completion of Training (step 4, no required docs) advances 20% -> 40%, idempotent repeat stays 40%
    step4_id = initial["steps"][3]["id"]
    after_one = client.put(
        f"/api/onboarding/steps/{step4_id}",
        json={"status": "done"},
        headers=dist_headers,
    ).json()
    assert after_one["percent_complete"] == 40

    repeat = client.post(
        f"/api/onboarding/steps/{step4_id}/complete",
        json={"completed": True},
        headers=dist_headers,
    ).json()
    assert repeat["percent_complete"] == 40

    # Document-backed step returns 409 on manual completion
    step2_id = initial["steps"][1]["id"]
    doc_step_res = client.put(
        f"/api/onboarding/steps/{step2_id}",
        json={"status": "done"},
        headers=dist_headers,
    )
    assert doc_step_res.status_code == 409

    # Completing KYC Form + Agreement via document uploads auto-completes Steps 2, 3, and Approval -> 100%
    r_kyc = client.post(
        "/api/documents/upload",
        data={"doc_type": "KYC Form"},
        files={"file": ("kyc_complete.pdf", b"%PDF-1.4\nkyc", "application/pdf")},
        headers=dist_headers,
    )
    assert r_kyc.status_code == 201
    r_agr = client.post(
        "/api/documents/upload",
        data={"doc_type": "Agreement"},
        files={"file": ("agr_complete.pdf", b"%PDF-1.4\nagr", "application/pdf")},
        headers=dist_headers,
    )
    assert r_agr.status_code == 201
    final_checklist = client.get("/api/onboarding/checklist", headers=dist_headers).json()
    assert final_checklist["percent_complete"] == 100
    assert final_checklist["next_step"] is None

    # Admin distributors list reflects 100%
    dist_rows = client.get("/api/admin/distributors", headers=admin_headers).json()["items"]
    ananya = next(row for row in dist_rows if row["email"] == "distributor@demo.com")
    assert ananya["onboarding_percent"] == 100


def test_dashboards_and_analytics_with_zero_guards(client: TestClient, db_session: Session) -> None:
    dist_headers = _headers(_login(client, "distributor@demo.com", "demo1234"))
    admin_headers = _headers(_login(client, "admin@demo.com", "demo1234"))

    dist_ov = client.get("/api/distributor/overview", headers=dist_headers)
    assert dist_ov.status_code == 200
    dist_body = dist_ov.json()
    assert dist_body["onboarding_percent"] == 20
    assert dist_body["open_tickets"] == 2
    assert len(dist_body["recent_tickets"]) == 3
    assert {"open_tickets", "onboarding_percent", "documents_pending", "questions_asked", "sparks", "recent_tickets", "steps", "next_step"} <= set(dist_body)
    valid_statuses = {"not_started", "in_progress", "done"}
    for step in dist_body["steps"]:
        assert {"id", "label", "title", "status"} <= set(step)
        assert isinstance(step["label"], str) and step["label"]
        assert isinstance(step["title"], str) and step["title"]
        assert step["status"] in valid_statuses
    assert isinstance(dist_body["next_step"], dict)
    assert isinstance(dist_body["next_step"]["label"], str) and dist_body["next_step"]["label"]
    assert dist_body["next_step"]["status"] == "in_progress"

    adm_ov = client.get("/api/admin/overview", headers=admin_headers)
    assert adm_ov.status_code == 200
    adm_body = adm_ov.json()
    assert adm_body["stats"]["total_distributors"] == 5
    assert adm_body["stats"]["open_tickets"] == 4
    assert len(adm_body["questions_per_day"]) == 14
    assert len(adm_body["system_health"]) == 4

    for rng in (7, 14, 30):
        an = client.get(f"/api/admin/analytics?range={rng}", headers=admin_headers)
        assert an.status_code == 200
        an_body = an.json()
        assert len(an_body["questions_over_time"]) == rng
        assert an_body["resolution"]["avg_hours"] > 0

    assert client.get("/api/admin/analytics?range=99", headers=admin_headers).status_code == 422

    # Empty tickets and messages tables must cleanly return zero averages without divide-by-zero errors
    db_session.query(Message).delete()
    db_session.query(Conversation).delete()
    db_session.query(TicketUpdate).delete()
    db_session.query(Ticket).delete()
    db_session.commit()
    an_empty = client.get("/api/admin/analytics?range=7", headers=admin_headers)
    assert an_empty.status_code == 200
    assert an_empty.json()["resolution"]["avg_hours"] == 0.0
    assert an_empty.json()["abstain_rate"] == 0.0

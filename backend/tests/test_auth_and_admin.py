from fastapi.testclient import TestClient
import pytest
from sqlalchemy.orm import Session

from app.config import Settings
from app.models.user import User


def _login(client: TestClient, email: str, password: str) -> dict:
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    return {"status": res.status_code, "body": res.json()}


def _auth_header(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _assert_no_password_hash(obj: object) -> None:
    assert "password_hash" not in repr(obj)


def test_health_connected_and_unreachable(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["database"] == "connected"
    assert "version" in body

    monkeypatch.setattr("app.main.check_db_connection", lambda: False)
    res_down = client.get("/api/health")
    assert res_down.status_code == 200
    down_body = res_down.json()
    assert down_body["database"] == "unreachable"
    assert "postgres" not in repr(down_body).lower()
    assert "sqlite" not in repr(down_body).lower()


def test_production_refuses_placeholder_jwt_secret(monkeypatch: pytest.MonkeyPatch) -> None:
    valid = {
        "ENV": "production",
        "JWT_SECRET": "x" * 32,
        "FRONTEND_ORIGINS": "https://bioassist.netlify.app",
        "DATABASE_URL": "postgresql://u:p@db.example.com:5432/postgres?sslmode=require",
    }
    Settings(**valid).validate_production_security()

    for bad_override in (
        {"JWT_SECRET": "change-me"},
        {"JWT_SECRET": "short-secret-123"},
        {"FRONTEND_ORIGINS": "*"},
        {"FRONTEND_ORIGINS": "http://localhost:5173"},
        {"FRONTEND_ORIGINS": "https://bioassist.netlify.app,http://127.0.0.1:5173"},
        {"FRONTEND_ORIGINS": ""},
        {"DATABASE_URL": ""},
        {"DATABASE_URL": "sqlite:///./bioassist_local.db"},
    ):
        with pytest.raises(RuntimeError):
            Settings(**{**valid, **bad_override}).validate_production_security()


def test_create_admin_and_production_seed_guard(
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.config import get_settings
    from scripts import create_admin, seed as seed_mod

    # Password < 12 chars or invalid email refused
    with pytest.raises(ValueError):
        create_admin.upsert_admin_from_env(
            db_session, environ={"ADMIN_EMAIL": "bad-email", "ADMIN_PASSWORD": "LongPassword123"}
        )
    with pytest.raises(ValueError):
        create_admin.upsert_admin_from_env(
            db_session, environ={"ADMIN_EMAIL": "prodadmin@biorad.in", "ADMIN_PASSWORD": "short123"}
        )

    created_email = create_admin.upsert_admin_from_env(
        db_session,
        environ={
            "ADMIN_EMAIL": "ProdAdmin@Biorad.in",
            "ADMIN_PASSWORD": "StrongAdminPassword99!",
            "ADMIN_NAME": "Prod Admin",
        },
    )
    assert created_email == "prodadmin@biorad.in"
    admin_row = db_session.query(User).filter(User.email == "prodadmin@biorad.in").one()
    assert admin_row.role == "ADMIN"
    assert admin_row.must_change_password is False
    assert admin_row.is_active is True

    # seed.py refuses ENV=production unless ALLOW_DEMO_SEED=1
    s = get_settings()
    monkeypatch.setattr(s, "ENV", "production")
    monkeypatch.delenv("ALLOW_DEMO_SEED", raising=False)
    with pytest.raises(RuntimeError):
        seed_mod.seed_database(db_session)

    monkeypatch.setenv("ALLOW_DEMO_SEED", "1")
    counts = seed_mod.seed_database(db_session)
    assert counts["users"] >= 1


def test_login_case_insensitive_and_me(client: TestClient) -> None:
    res = client.post("/api/auth/login", json={"email": "DISTRIBUTOR@DEMO.COM", "password": "demo1234"})
    assert res.status_code == 200
    data = res.json()
    _assert_no_password_hash(data)
    assert data["user"]["email"] == "distributor@demo.com"
    assert data["user"]["role"] == "DISTRIBUTOR"
    assert data["user"]["must_change_password"] is False

    me_res = client.get("/api/auth/me", headers=_auth_header(data["token"]))
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "distributor@demo.com"
    _assert_no_password_hash(me_res.json())

    assert client.get("/api/auth/me").status_code == 401


def test_login_failures_same_message_and_lockout(client: TestClient) -> None:
    bad_email = _login(client, "missing@demo.com", "demo1234")
    bad_pw = _login(client, "distributor@demo.com", "wrongpw1")
    assert bad_email["status"] == 401
    assert bad_pw["status"] == 401
    assert bad_email["body"]["detail"] == bad_pw["body"]["detail"] == "Invalid email or password"

    for _ in range(4):
        fail = _login(client, "distributor@demo.com", "wrongpw1")
        assert fail["status"] == 401

    locked = _login(client, "distributor@demo.com", "demo1234")
    assert locked["status"] == 423
    assert locked["body"]["detail"] == "Too many attempts, try later"


def test_disabled_user_returns_403(client: TestClient, db_session: Session) -> None:
    user = db_session.query(User).filter(User.email == "distributor@demo.com").one()
    user.is_active = False
    db_session.commit()

    res = _login(client, "distributor@demo.com", "demo1234")
    assert res["status"] == 403
    assert res["body"]["detail"] == "Account disabled"


def test_distributor_gets_403_on_all_admin_routes(client: TestClient) -> None:
    token = _login(client, "distributor@demo.com", "demo1234")["body"]["token"]
    headers = _auth_header(token)

    assert client.get("/api/admin/distributors", headers=headers).status_code == 403
    assert (
        client.post(
            "/api/admin/distributors",
            json={"email": "a@demo.com"},
            headers=headers,
        ).status_code
        == 403
    )
    assert client.put("/api/admin/distributors/some-id", json={"name": "B"}, headers=headers).status_code == 403
    assert client.patch("/api/admin/distributors/some-id", json={"name": "B"}, headers=headers).status_code == 403
    assert client.post("/api/admin/distributors/some-id/reset-password", headers=headers).status_code == 403


def test_forced_password_change_flow_and_one_time_guard(client: TestClient) -> None:
    login_res = _login(client, "newdistributor@demo.com", "temp1234")
    assert login_res["status"] == 200
    token = login_res["body"]["token"]
    assert login_res["body"]["user"]["must_change_password"] is True
    headers = _auth_header(token)

    # /me is allowed
    assert client.get("/api/auth/me", headers=headers).status_code == 200

    # Other protected routes must return 403 password_change_required
    blocked = client.post("/api/auth/logout", headers=headers)
    assert blocked.status_code == 403
    assert blocked.json()["detail"] == "password_change_required"

    # Weak passwords rejected
    for weak in ("short1", "onlyletters", "12345678"):
        res_weak = client.post(
            "/api/auth/change-password",
            json={"current_password": "temp1234", "new_password": weak},
            headers=headers,
        )
        assert res_weak.status_code == 422

    # Same password rejected
    res_same = client.post(
        "/api/auth/change-password",
        json={"current_password": "temp1234", "new_password": "temp1234"},
        headers=headers,
    )
    assert res_same.status_code == 400

    # Valid change succeeds and issues fresh token with must_change_password=false
    changed = client.post(
        "/api/auth/change-password",
        json={"current_password": "temp1234", "new_password": "NewPassword9"},
        headers=headers,
    )
    assert changed.status_code == 200
    changed_body = changed.json()
    _assert_no_password_hash(changed_body)
    assert changed_body["user"]["must_change_password"] is False
    fresh_headers = _auth_header(changed_body["token"])

    # Normal routes now work
    assert client.post("/api/auth/logout", headers=fresh_headers).status_code == 200

    # Second attempt to change-password returns 403
    second = client.post(
        "/api/auth/change-password",
        json={"current_password": "NewPassword9", "new_password": "AnotherPass1"},
        headers=fresh_headers,
    )
    assert second.status_code == 403


def test_admin_create_update_reset_and_duplicate_email(client: TestClient) -> None:
    admin_token = _login(client, "admin@demo.com", "demo1234")["body"]["token"]
    admin_headers = _auth_header(admin_token)

    list_res = client.get("/api/admin/distributors", headers=admin_headers)
    assert list_res.status_code == 200
    _assert_no_password_hash(list_res.json())
    assert len(list_res.json()["items"]) == 5

    create_res = client.post(
        "/api/admin/distributors",
        json={"email": "Rohan@Demo.in"},
        headers=admin_headers,
    )
    assert create_res.status_code == 201
    created = create_res.json()
    _assert_no_password_hash(created)
    temp_pw = created["temporary_password"]
    assert len(temp_pw) == 12
    assert created["distributor"]["email"] == "rohan@demo.in"
    assert created["distributor"]["name"] == "rohan"
    assert created["distributor"]["company"] == ""
    assert created["distributor"]["city"] is None
    assert created["distributor"]["must_change_password"] is True

    # Duplicate email (including different case) returns 409
    dup_res = client.post(
        "/api/admin/distributors",
        json={"email": "ROHAN@demo.in"},
        headers=admin_headers,
    )
    assert dup_res.status_code == 409

    # Created user can log in with the temporary password
    new_login = _login(client, "rohan@demo.in", temp_pw)
    assert new_login["status"] == 200
    assert new_login["body"]["user"]["must_change_password"] is True
    assert "city" in new_login["body"]["user"]

    # Admin updates distributor
    dist_id = created["distributor"]["id"]
    upd_res = client.put(
        f"/api/admin/distributors/{dist_id}",
        json={"name": "Rohan V.", "company": "Verma Diagnostics", "is_active": True},
        headers=admin_headers,
    )
    assert upd_res.status_code == 200
    assert upd_res.json()["name"] == "Rohan V."
    _assert_no_password_hash(upd_res.json())

    # Admin resets password -> returns new temp password that works
    reset_res = client.post(f"/api/admin/distributors/{dist_id}/reset-password", headers=admin_headers)
    assert reset_res.status_code == 200
    new_temp_pw = reset_res.json()["temporary_password"]
    assert len(new_temp_pw) == 12
    assert _login(client, "rohan@demo.in", new_temp_pw)["status"] == 200


def test_complete_profile_flow_validations_and_guards(client: TestClient) -> None:
    admin_token = _login(client, "admin@demo.com", "demo1234")["body"]["token"]
    admin_headers = _auth_header(admin_token)

    # Admin cannot call complete-profile (403)
    admin_attempt = client.post(
        "/api/auth/complete-profile",
        json={"name": "Admin User", "company": "Biorad", "city": "Pune", "new_password": "AdminPass1"},
        headers=admin_headers,
    )
    assert admin_attempt.status_code == 403

    # Admin creates distributor with email only -> returns temp password
    create_res = client.post(
        "/api/admin/distributors",
        json={"email": "Priya.Sharma@Demo.in"},
        headers=admin_headers,
    )
    assert create_res.status_code == 201
    temp_pw = create_res.json()["temporary_password"]
    assert len(temp_pw) == 12

    # Case-insensitive duplicate returns 409
    assert (
        client.post(
            "/api/admin/distributors",
            json={"email": "priya.sharma@demo.in"},
            headers=admin_headers,
        ).status_code
        == 409
    )

    first_login = _login(client, "priya.sharma@demo.in", temp_pw)
    assert first_login["status"] == 200
    assert first_login["body"]["user"]["must_change_password"] is True
    assert first_login["body"]["user"]["city"] is None
    temp_headers = _auth_header(first_login["body"]["token"])

    # Protected routes are still blocked until profile completion
    blocked = client.get("/api/onboarding/checklist", headers=temp_headers)
    assert blocked.status_code == 403
    assert blocked.json()["detail"] == "password_change_required"

    # Reject short/blank profile fields and weak passwords (422)
    for bad_payload in (
        {"name": "A", "company": "CoName", "city": "Pune", "new_password": "ValidPass1"},
        {"name": "Priya", "company": " ", "city": "Pune", "new_password": "ValidPass1"},
        {"name": "Priya", "company": "Med Labs", "city": "X", "new_password": "ValidPass1"},
        {"name": "Priya", "company": "Med Labs", "city": "Pune", "new_password": "short1"},
        {"name": "Priya", "company": "Med Labs", "city": "Pune", "new_password": "onlyletters"},
        {"name": "Priya", "company": "Med Labs", "city": "Pune", "new_password": "12345678"},
    ):
        assert client.post("/api/auth/complete-profile", json=bad_payload, headers=temp_headers).status_code == 422

    # Identical to temporary password rejected (400)
    same_pw = client.post(
        "/api/auth/complete-profile",
        json={"name": "Priya Sharma", "company": "Sharma Labs", "city": "Pune", "new_password": temp_pw},
        headers=temp_headers,
    )
    assert same_pw.status_code == 400

    # Valid complete-profile saves details, clears must_change_password, and issues fresh token
    done = client.post(
        "/api/auth/complete-profile",
        json={
            "name": "  Priya Sharma  ",
            "company": "  Sharma Diagnostics  ",
            "city": "  Pune  ",
            "new_password": "PriyaPass9",
        },
        headers=temp_headers,
    )
    assert done.status_code == 200
    body = done.json()
    _assert_no_password_hash(body)
    assert body["user"]["name"] == "Priya Sharma"
    assert body["user"]["company"] == "Sharma Diagnostics"
    assert body["user"]["city"] == "Pune"
    assert body["user"]["must_change_password"] is False
    fresh_headers = _auth_header(body["token"])

    # /me returns saved city & profile
    me_res = client.get("/api/auth/me", headers=fresh_headers)
    assert me_res.status_code == 200
    assert me_res.json()["city"] == "Pune"
    assert me_res.json()["company"] == "Sharma Diagnostics"

    # Old temporary password no longer logs in; new password does
    assert _login(client, "priya.sharma@demo.in", temp_pw)["status"] == 401
    assert _login(client, "priya.sharma@demo.in", "PriyaPass9")["status"] == 200

    # Calling complete-profile again after completion returns 403
    second = client.post(
        "/api/auth/complete-profile",
        json={"name": "Priya S", "company": "Other", "city": "Mumbai", "new_password": "AnotherPass2"},
        headers=fresh_headers,
    )
    assert second.status_code == 403

    # Distributor token still gets 403 on admin routes
    assert client.get("/api/admin/distributors", headers=fresh_headers).status_code == 403
    assert client.post("/api/admin/distributors", json={"email": "x@demo.in"}, headers=fresh_headers).status_code == 403

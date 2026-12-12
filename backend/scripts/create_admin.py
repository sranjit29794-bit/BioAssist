"""Create or update a production ADMIN account from environment variables.

Required env vars:
    ADMIN_EMAIL
    ADMIN_PASSWORD  (minimum 12 characters; never logged or printed)

Optional env vars:
    ADMIN_NAME      (default: "BioAssist Admin")
    ADMIN_COMPANY   (default: "Biorad Medisys")

Usage:
    python scripts/create_admin.py
"""
from __future__ import annotations

import os
from pathlib import Path
import re
import sys

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from sqlalchemy import func, select  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from app.database import SessionLocal  # noqa: E402
from app.models.user import User, utc_now  # noqa: E402
from app.security import hash_password  # noqa: E402

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
MIN_ADMIN_PASSWORD_LEN = 12


def upsert_admin_from_env(db: Session, *, environ: dict[str, str] | None = None) -> str:
    """Create or update an ADMIN user from ADMIN_EMAIL and ADMIN_PASSWORD env variables."""
    env = environ if environ is not None else os.environ
    raw_email = (env.get("ADMIN_EMAIL") or "").strip().lower()
    raw_password = env.get("ADMIN_PASSWORD") or ""
    admin_name = (env.get("ADMIN_NAME") or "BioAssist Admin").strip()[:120] or "BioAssist Admin"
    admin_company = (env.get("ADMIN_COMPANY") or "Biorad Medisys").strip()[:200] or "Biorad Medisys"

    if not raw_email or not _EMAIL_RE.match(raw_email):
        raise ValueError("ADMIN_EMAIL must be set to a valid email address.")
    if len(raw_password) < MIN_ADMIN_PASSWORD_LEN:
        raise ValueError(
            f"ADMIN_PASSWORD must be at least {MIN_ADMIN_PASSWORD_LEN} characters long."
        )

    now = utc_now()
    pw_hash = hash_password(raw_password)
    user = db.scalar(select(User).where(func.lower(User.email) == raw_email))

    if user is None:
        user = User(
            name=admin_name,
            email=raw_email,
            password_hash=pw_hash,
            role="ADMIN",
            company=admin_company,
            is_active=True,
            must_change_password=False,
            password_changed_at=now,
            failed_logins=0,
            locked_until=None,
            created_at=now,
        )
        db.add(user)
    else:
        user.password_hash = pw_hash
        user.role = "ADMIN"
        user.is_active = True
        user.must_change_password = False
        user.password_changed_at = now
        user.failed_logins = 0
        user.locked_until = None
        if env.get("ADMIN_NAME"):
            user.name = admin_name
        if env.get("ADMIN_COMPANY"):
            user.company = admin_company

    db.commit()
    return raw_email


def main() -> int:
    try:
        with SessionLocal() as db:
            email = upsert_admin_from_env(db)
    except ValueError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1
    print(f"Admin account ready for {email}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

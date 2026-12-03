from datetime import datetime, timedelta, timezone
import re
import secrets
import string
import bcrypt
import jwt

from app.config import settings

TEMP_PW_ALPHABET = string.ascii_letters + string.digits


def hash_password(password: str) -> str:
    """Hash a plaintext password with bcrypt."""
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plaintext password against a stored bcrypt hash."""
    if not plain_password or not password_hash:
        return False
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), password_hash.encode("utf-8"))
    except ValueError:
        return False


def validate_password_strength(password: str) -> None:
    """Enforce password rules: >= 8 chars, at least one letter and one number."""
    if len(password) < 8:
        raise ValueError("Password must be at least 8 characters long.")
    if not re.search(r"[A-Za-z]", password):
        raise ValueError("Password must contain at least one letter.")
    if not re.search(r"[0-9]", password):
        raise ValueError("Password must contain at least one number.")


def generate_temporary_password(length: int = 12) -> str:
    """Generate a cryptographically random temporary password containing letters and digits."""
    if length < 8:
        raise ValueError("Temporary password length must be at least 8.")
    chars = [
        secrets.choice(string.ascii_uppercase),
        secrets.choice(string.ascii_lowercase),
        secrets.choice(string.digits),
        *[secrets.choice(TEMP_PW_ALPHABET) for _ in range(length - 3)],
    ]
    secrets.SystemRandom().shuffle(chars)
    return "".join(chars)


def create_access_token(user_id: str, role: str, expires_minutes: int | None = None) -> str:
    """Issue a signed JWT with sub, role, and exp claims."""
    ttl = expires_minutes or settings.ACCESS_TOKEN_EXPIRE_MINUTES
    exp = datetime.now(timezone.utc) + timedelta(minutes=ttl)
    payload = {"sub": user_id, "role": role, "exp": exp}
    return jwt.encode(payload, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)


def decode_access_token(token: str) -> dict:
    """Decode and validate a signed JWT, raising jwt.PyJWTError on failure."""
    return jwt.decode(token, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM])

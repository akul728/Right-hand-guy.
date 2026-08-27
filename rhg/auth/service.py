"""Password / master-key services.

Login flow:
1. Verify the password against the bcrypt hash.
2. Derive the master key (Argon2id / scrypt) using the stored salt + params.
3. Build a Session with the in-memory master key.

The master key never touches disk after derivation.
"""
from __future__ import annotations

import base64
import json
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Optional

import bcrypt
from sqlalchemy import select

from rhg.crypto.kdf import (
    MASTER_KEY_LEN,
    derive_master_key,
    generate_salt,
    kdf_parameters,
)
from rhg.crypto.vault import VaultCipher
from rhg.db import get_session
from rhg.db.models import AuthSecret, AuditLog, User


# bcrypt has a 72-byte password limit; we pre-hash with SHA-256 to lift it
# while keeping a single fixed-size input to bcrypt. This is a standard
# approach (see e.g. passlib docs).
def _bcrypt_input(password: str) -> bytes:
    import hashlib
    return hashlib.sha256(password.encode("utf-8")).digest()


def hash_password(password: str) -> str:
    return bcrypt.hashpw(_bcrypt_input(password), bcrypt.gensalt(rounds=12)).decode("utf-8")


def verify_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(_bcrypt_input(password), hashed.encode("utf-8"))
    except (ValueError, TypeError):
        return False


def _b64(b: bytes) -> str:
    return base64.b64encode(b).decode("ascii")


def _b64d(s: str) -> bytes:
    return base64.b64decode(s.encode("ascii"))


def _audit(actor: str, event: str, detail: str = "") -> None:
    with get_session() as s:
        s.add(AuditLog(actor=actor, event=event, detail=detail[:1024]))


# --- Public API ----------------------------------------------------------

def ensure_user(username: str, display_name: str = "") -> Optional[User]:
    """Return the existing user, or None if not yet bootstrapped."""
    with get_session() as s:
        u = s.scalar(select(User).where(User.username == username))
        if u is None:
            return None
        if display_name and not u.display_name:
            u.display_name = display_name
        return u


def bootstrap_user(username: str, password: str, display_name: str = "") -> User:
    """Create the first user. Raises if a user already exists."""
    if not username or not password:
        raise ValueError("username and password are required")
    if len(password) < 8:
        raise ValueError("password must be at least 8 characters")

    with get_session() as s:
        existing = s.scalar(select(User).where(User.username == username))
        if existing is not None:
            raise ValueError("user already exists")

        user = User(username=username, display_name=display_name or username)
        s.add(user)
        s.flush()  # populate user.id

        salt = generate_salt(16)
        params = kdf_parameters()
        secret = AuthSecret(
            user_id=user.id,
            password_hash=hash_password(password),
            kdf_params=json.dumps(params),
            salt_b64=_b64(salt),
            kek_salt_b64=_b64(generate_salt(16)),
        )
        s.add(secret)
        s.flush()

    _audit("system", "user.created", f"username={username}")
    return user


@dataclass
class LoginResult:
    ok: bool
    user: Optional[User]
    cipher: Optional[VaultCipher]
    reason: str = ""


def login(username: str, password: str) -> LoginResult:
    with get_session() as s:
        user = s.scalar(select(User).where(User.username == username))
        if user is None or not user.is_active:
            _audit(username or "?", "login.failed", "no such user")
            return LoginResult(False, None, None, "no such user")

        secret = s.scalar(select(AuthSecret).where(AuthSecret.user_id == user.id))
        if secret is None or not verify_password(password, secret.password_hash):
            _audit(username, "login.failed", "bad password")
            return LoginResult(False, None, None, "incorrect password")

        params = json.loads(secret.kdf_params)
        salt = _b64d(secret.salt_b64)
        master_key = derive_master_key(password, salt, params)
        if len(master_key) != MASTER_KEY_LEN:
            _audit(username, "login.failed", "kdf returned wrong length")
            return LoginResult(False, None, None, "internal error")

        cipher = VaultCipher.from_master(master_key)
        user.last_login_at = datetime.now(timezone.utc)
        _audit(username, "login.ok")
        return LoginResult(True, user, cipher)


def change_password(username: str, old_password: str, new_password: str) -> bool:
    """Rotate the password (re-derives the master key with a fresh salt).

    This does NOT re-encrypt vault files — those are protected by per-file
    DEKs wrapped by a KEK derived from the master key. Since the master
    key changes, the wrapped DEKs become unreadable with the new key.
    For a production system we would re-wrap them here; for this sample
    we surface the limitation in the UI.
    """
    if len(new_password) < 8:
        raise ValueError("new password must be at least 8 characters")

    with get_session() as s:
        user = s.scalar(select(User).where(User.username == username))
        if user is None:
            return False
        secret = s.scalar(select(AuthSecret).where(AuthSecret.user_id == user.id))
        if secret is None or not verify_password(old_password, secret.password_hash):
            _audit(username, "password.change.failed", "bad current password")
            return False

        secret.password_hash = hash_password(new_password)
        secret.salt_b64 = _b64(generate_salt(16))
        secret.kdf_params = json.dumps(kdf_parameters())

    _audit(username, "password.changed")
    return True

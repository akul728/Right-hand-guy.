"""SQLAlchemy ORM models.

Tables:
- users                 : one per installation (single-user today, but the
                          model leaves room for a future multi-user mode).
- auth_secrets          : per-user password hash + KDF params + master
                          KEK-salt. The *actual* master key is derived
                          on login and held in memory.
- vault_items           : metadata for encrypted files in the vault.
- peer_devices          : LAN peers we've paired with (TOFU fingerprint).
- sync_log              : append-only record of sync events.
- audit_log             : append-only record of security-relevant events
                          (logins, vault accesses, network scans, etc.).
"""
from __future__ import annotations

import datetime as _dt

from sqlalchemy import (
    BigInteger,
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


def _utcnow() -> _dt.datetime:
    return _dt.datetime.now(_dt.timezone.utc)


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    username: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    display_name: Mapped[str] = mapped_column(String(128), nullable=False, default="")
    created_at: Mapped[_dt.datetime] = mapped_column(DateTime, default=_utcnow)
    last_login_at: Mapped[_dt.datetime | None] = mapped_column(DateTime, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    secret: Mapped["AuthSecret"] = relationship(back_populates="user", uselist=False)


class AuthSecret(Base):
    __tablename__ = "auth_secrets"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    # KDF parameters used to derive the master key. JSON string.
    kdf_params: Mapped[str] = mapped_column(Text, nullable=False)
    # Salt used for the master key derivation.
    salt_b64: Mapped[str] = mapped_column(String(128), nullable=False)
    # Master KEK salt (currently unused; reserved for future "secondary
    # passphrase" features).
    kek_salt_b64: Mapped[str] = mapped_column(String(128), nullable=False)
    created_at: Mapped[_dt.datetime] = mapped_column(DateTime, default=_utcnow)
    updated_at: Mapped[_dt.datetime] = mapped_column(DateTime, default=_utcnow, onupdate=_utcnow)

    user: Mapped[User] = relationship(back_populates="secret")


class VaultItem(Base):
    __tablename__ = "vault_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    # Path relative to vault_dir() — never store absolute paths.
    rel_path: Mapped[str] = mapped_column(String(512), unique=True, nullable=False)
    display_name: Mapped[str] = mapped_column(String(255), nullable=False)
    mime_hint: Mapped[str] = mapped_column(String(128), nullable=False, default="application/octet-stream")
    size_bytes: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    created_at: Mapped[_dt.datetime] = mapped_column(DateTime, default=_utcnow)
    updated_at: Mapped[_dt.datetime] = mapped_column(DateTime, default=_utcnow, onupdate=_utcnow)
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    # Whether this file is replicated across paired peers.
    replicate: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class PeerDevice(Base):
    __tablename__ = "peer_devices"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    peer_id: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    display_name: Mapped[str] = mapped_column(String(128), nullable=False)
    host: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    last_seen: Mapped[_dt.datetime | None] = mapped_column(DateTime, nullable=True)
    trusted: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    last_error: Mapped[str] = mapped_column(String(255), nullable=False, default="")


class SyncLog(Base):
    __tablename__ = "sync_log"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    peer_id: Mapped[str] = mapped_column(String(64), nullable=False)
    direction: Mapped[str] = mapped_column(String(8), nullable=False)  # push|pull
    item_rel_path: Mapped[str] = mapped_column(String(512), nullable=False)
    bytes: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    ok: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    message: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    at: Mapped[_dt.datetime] = mapped_column(DateTime, default=_utcnow)


class AuditLog(Base):
    __tablename__ = "audit_log"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    at: Mapped[_dt.datetime] = mapped_column(DateTime, default=_utcnow)
    actor: Mapped[str] = mapped_column(String(64), nullable=False, default="user")
    event: Mapped[str] = mapped_column(String(64), nullable=False)
    detail: Mapped[str] = mapped_column(Text, nullable=False, default="")
    __table_args__ = (UniqueConstraint("at", "event", name="_audit_unique"),)

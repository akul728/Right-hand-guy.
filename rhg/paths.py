"""Filesystem layout for Right-Hand Guy.

Centralised so every module asks one place where things live. We follow the
XDG-style layout on Linux/macOS and APPDATA on Windows.
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

APP_NAME = "RightHandGuy"


def _platform_root() -> Path:
    if sys.platform == "win32":
        base = os.environ.get("APPDATA") or str(Path.home() / "AppData" / "Roaming")
        return Path(base) / APP_NAME
    if sys.platform == "darwin":
        return Path.home() / "Library" / "Application Support" / APP_NAME
    base = os.environ.get("XDG_DATA_HOME") or str(Path.home() / ".local" / "share")
    return Path(base) / APP_NAME


def data_dir() -> Path:
    return _platform_root()


def db_path() -> Path:
    return data_dir() / "rhg.sqlite3"


def log_path() -> Path:
    return data_dir() / "rhg.log"


def vault_dir() -> Path:
    """Where encrypted blobs are stored on disk."""
    p = data_dir() / "vault"
    p.mkdir(parents=True, exist_ok=True)
    return p


def identity_dir() -> Path:
    p = data_dir() / "identity"
    p.mkdir(parents=True, exist_ok=True)
    return p


def device_cert_path() -> Path:
    return identity_dir() / "device.crt.pem"


def device_key_path() -> Path:
    return identity_dir() / "device.key.pem"


def trusted_peers_dir() -> Path:
    p = identity_dir() / "trusted_peers"
    p.mkdir(parents=True, exist_ok=True)
    return p


def ensure_app_dirs() -> None:
    for fn in (data_dir, vault_dir, identity_dir, trusted_peers_dir):
        fn()

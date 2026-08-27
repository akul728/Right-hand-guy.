"""In-memory session state.

A single global session is fine for a single-user app. The master key
lives only on the `cipher` attribute; the UI calls `lock()` to wipe it.
"""
from __future__ import annotations

import threading
from dataclasses import dataclass
from typing import Optional

from rhg.crypto.vault import VaultCipher


@dataclass
class Session:
    username: str = ""
    display_name: str = ""
    cipher: Optional[VaultCipher] = None

    def is_authenticated(self) -> bool:
        return bool(self.username) and self.cipher is not None

    def lock(self) -> None:
        if self.cipher is not None:
            self.cipher.lock()
        self.cipher = None
        self.username = ""
        self.display_name = ""


_lock = threading.Lock()
_current: Session = Session()


def current_session() -> Session:
    return _current


def lock_session() -> None:
    with _lock:
        _current.lock()

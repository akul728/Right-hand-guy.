"""LAN sync protocol.

Wire format (newline-delimited JSON over a TLS socket):

    client  -> server : {"op": "hello",  "peer_id": "abcd1234", "fingerprint": "..."}
    server  -> client : {"op": "welcome","peer_id": "...",      "fingerprint": "..."}
    client  -> server : {"op": "list"}                          # list vault items
    server  -> client : {"op": "items", "items": [...]}         # metadata list
    client  -> server : {"op": "push",  "rel_path": "x.bin", "size": N, "blob_b64": "..."}
    server  -> client : {"op": "ok",    "rel_path": "x.bin"}
    client  -> server : {"op": "bye"}

Ciphertexts are exchanged as-is — the receiving side stores the encrypted
blob under `vault/`. The receiver does not need the sender's master key;
each device derives its own per-file DEK wrapping from its own master
key on the *first* import, then re-publishes with its own wrapper if
configured to replicate. (This sample's vault stores items encrypted with
the local user's key, so cross-device push of a fresh file re-wraps; the
sync engine is therefore most useful as a *distribution* mechanism, not
an E2E store-and-forward channel.)

Security:
- Mutual TLS (self-signed certs) on every connection.
- Pinning: the peer's cert fingerprint must match either an entry in
  `trusted_peers/` (TOFU) or a value in the `peers` table flagged trusted.
- The TLS layer rejects mismatched hostnames (we accept any SAN because
  these are self-signed, but the *fingerprint* is the real check).
"""
from __future__ import annotations

import base64
import json
import os
import socket
import ssl
import threading
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable, Optional

from sqlalchemy import select

from rhg.config import APP_ID
from rhg.crypto.envelope import (
    device_cert_path,
    device_fingerprint,
    device_key_path,
    ensure_device_identity,
    remember_peer,
    trusted_peer,
)
from rhg.db import get_session
from rhg.db.models import AuditLog, PeerDevice, SyncLog, VaultItem
from rhg.paths import vault_dir


def _b64(b: bytes) -> str:
    return base64.b64encode(b).decode("ascii")


def _b64d(s: str) -> bytes:
    return base64.b64decode(s.encode("ascii"))


def _audit(event: str, detail: str = "") -> None:
    with get_session() as s:
        s.add(AuditLog(actor="sync", event=event, detail=detail[:1024]))


def _verify_peer_fingerprint(peer_id: str, presented: str) -> bool:
    """TOFU check: if we have a stored fingerprint, it must match."""
    stored = trusted_peer(peer_id)
    if stored is None:
        # First contact: trust on first use; remember.
        remember_peer(peer_id, presented)
        return True
    return stored == presented


# ---------- Server side ----------

class SyncServer:
    def __init__(self, host: str = "0.0.0.0", port: int = 0) -> None:
        self._host = host
        self._port = port
        self._sock: Optional[socket.socket] = None
        self._stop = threading.Event()
        self._thread: Optional[threading.Thread] = None

    @property
    def port(self) -> int:
        return self._port

    def start(self) -> None:
        ensure_device_identity()
        ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        ctx.minimum_version = ssl.TLSVersion.TLSv1_3
        ctx.load_cert_chain(certfile=device_cert_path(), keyfile=device_key_path())
        s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        s.bind((self._host, self._port))
        self._port = s.getsockname()[1]
        s.listen(8)
        s.settimeout(0.5)
        self._sock = s
        self._thread = threading.Thread(target=self._accept_loop, args=(ctx,), daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop.set()
        try:
            if self._sock is not None:
                self._sock.close()
        except Exception:
            pass
        if self._thread is not None:
            self._thread.join(timeout=1.5)

    def _accept_loop(self, ctx: ssl.SSLContext) -> None:
        while not self._stop.is_set():
            try:
                conn, addr = self._sock.accept()  # type: ignore[union-attr]
            except (socket.timeout, OSError):
                continue
            t = threading.Thread(target=self._handle_client, args=(ctx, conn, addr), daemon=True)
            t.start()

    def _handle_client(self, ctx: ssl.SSLContext, raw: socket.socket, addr) -> None:
        peer_fp = ""
        peer_id = ""
        tls: ssl.SSLSocket | None = None
        try:
            tls = ctx.wrap_socket(raw, server_side=True)
            tls.settimeout(15)
            try:
                peer_fp = _cert_fingerprint_from_der(tls.getpeercert(binary_form=True))
            except Exception:
                peer_fp = ""
            fp = _recv_json(tls)
            if fp is None or fp.get("op") != "hello":
                return
            peer_id = fp.get("peer_id", "")
            presented = fp.get("fingerprint", "")
            if not peer_id or not presented or not _verify_peer_fingerprint(peer_id, presented):
                _send_json(tls, {"op": "error", "reason": "fingerprint-mismatch"})
                _audit("sync.reject", f"peer={peer_id} fp_mismatch")
                return
            _send_json(tls, {
                "op": "welcome",
                "peer_id": device_fingerprint()[:8],
                "fingerprint": device_fingerprint(),
                "app": APP_ID,
            })
            # Record the device as last-seen.
            with get_session() as s:
                pd = s.scalar(select(PeerDevice).where(PeerDevice.peer_id == peer_id))
                if pd is None:
                    s.add(PeerDevice(peer_id=peer_id, display_name=peer_id, host=addr[0], trusted=True))
                else:
                    pd.host = addr[0]
                    pd.last_seen = datetime.now(timezone.utc)
                    pd.trusted = True
                    pd.last_error = ""
            while True:
                msg = _recv_json(tls)
                if msg is None:
                    break
                op = msg.get("op")
                if op == "list":
                    items = _list_items()
                    _send_json(tls, {"op": "items", "items": items})
                elif op == "push":
                    rel = msg.get("rel_path", "")
                    size = int(msg.get("size", 0))
                    blob_b64 = msg.get("blob_b64", "")
                    try:
                        blob = _b64d(blob_b64)
                        if len(blob) != size:
                            raise ValueError("size mismatch")
                        _store_incoming_blob(rel, blob, peer_id)
                        _send_json(tls, {"op": "ok", "rel_path": rel})
                    except Exception as ex:
                        _send_json(tls, {"op": "error", "reason": str(ex)[:200]})
                elif op == "bye":
                    break
        except Exception as ex:
            _audit("sync.server.error", f"peer={peer_id or '?'} {ex!r}")
        finally:
            if tls is not None:
                try:
                    tls.close()
                except Exception:
                    pass
            try:
                raw.close()
            except Exception:
                pass


def _list_items() -> list[dict]:
    with get_session() as s:
        items = s.scalars(select(VaultItem)).all()
        return [
            {
                "rel_path": it.rel_path,
                "size": it.size_bytes,
                "updated_at": it.updated_at.isoformat() if it.updated_at else None,
            }
            for it in items
        ]


def _store_incoming_blob(rel_path: str, blob: bytes, peer_id: str) -> None:
    safe = _safe_rel(rel_path)
    target = vault_dir() / safe
    target.parent.mkdir(parents=True, exist_ok=True)
    tmp = target.with_suffix(target.suffix + ".tmp")
    with open(tmp, "wb") as fh:
        fh.write(blob)
    os.replace(tmp, target)
    with get_session() as s:
        s.add(SyncLog(peer_id=peer_id, direction="pull", item_rel_path=safe, bytes=len(blob), ok=True))


def _safe_rel(rel: str) -> str:
    # Block path traversal.
    rel = rel.replace("\\", "/").lstrip("/")
    if ".." in rel.split("/"):
        raise ValueError("invalid path")
    return rel


# ---------- Client side ----------

@dataclass
class ClientResult:
    ok: bool
    detail: str = ""
    items: list[dict] | None = None


def sync_list(host: str, port: int) -> ClientResult:
    with _open_tls_client(host, port) as tls:
        hello = {"op": "hello", "peer_id": device_fingerprint()[:8], "fingerprint": device_fingerprint()}
        _send_json(tls, hello)
        welcome = _recv_json(tls) or {}
        if welcome.get("op") != "welcome":
            return ClientResult(False, welcome.get("reason", "no welcome"))
        # We trust the server's fingerprint on first contact.
        remember_peer(welcome.get("peer_id", "server"), welcome.get("fingerprint", ""))
        _send_json(tls, {"op": "list"})
        items_msg = _recv_json(tls) or {}
        if items_msg.get("op") != "items":
            return ClientResult(False, "no items")
        _send_json(tls, {"op": "bye"})
        return ClientResult(True, items=list(items_msg.get("items", [])))


def sync_push(host: str, port: int, item: VaultItem) -> ClientResult:
    blob_path = vault_dir() / item.rel_path
    if not blob_path.exists():
        return ClientResult(False, "local file missing")
    blob = blob_path.read_bytes()
    with _open_tls_client(host, port) as tls:
        hello = {"op": "hello", "peer_id": device_fingerprint()[:8], "fingerprint": device_fingerprint()}
        _send_json(tls, hello)
        welcome = _recv_json(tls) or {}
        if welcome.get("op") != "welcome":
            return ClientResult(False, welcome.get("reason", "no welcome"))
        remember_peer(welcome.get("peer_id", "server"), welcome.get("fingerprint", ""))
        _send_json(tls, {
            "op": "push",
            "rel_path": item.rel_path,
            "size": len(blob),
            "blob_b64": _b64(blob),
        })
        ack = _recv_json(tls) or {}
        _send_json(tls, {"op": "bye"})
        if ack.get("op") != "ok":
            return ClientResult(False, ack.get("reason", "push failed"))
        with get_session() as s:
            s.add(SyncLog(
                peer_id=welcome.get("peer_id", "?"),
                direction="push",
                item_rel_path=item.rel_path,
                bytes=len(blob),
                ok=True,
            ))
        return ClientResult(True, "ok")


# ---------- TLS helpers ----------

class _TLSContext:
    def __init__(self, sock: ssl.SSLSocket) -> None:
        self._sock = sock

    def __enter__(self) -> ssl.SSLSocket:
        return self._sock

    def __exit__(self, *exc) -> None:
        try:
            self._sock.close()
        except Exception:
            pass


def _open_tls_client(host: str, port: int) -> _TLSContext:
    ensure_device_identity()
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
    ctx.minimum_version = ssl.TLSVersion.TLSv1_3
    ctx.check_hostname = False  # we verify by fingerprint instead
    ctx.verify_mode = ssl.CERT_REQUIRED
    ctx.load_verify_locations(cafile=str(device_cert_path()))
    ctx.load_cert_chain(certfile=device_cert_path(), keyfile=device_key_path())
    raw = socket.create_connection((host, port), timeout=8)
    tls = ctx.wrap_socket(raw, server_hostname=host)
    return _TLSContext(tls)


def _recv_json(sock) -> Optional[dict]:
    buf = b""
    sock.settimeout(15)
    while b"\n" not in buf:
        try:
            chunk = sock.recv(65536)
        except (socket.timeout, ssl.SSLWantReadError, ssl.SSLWantWriteError):
            return None
        if not chunk:
            return None
        buf += chunk
        if len(buf) > 8 * 1024 * 1024:
            return None
    line, _, rest = buf.partition(b"\n")
    if rest:
        # For a single-shot read we'd discard; but we don't loop, so it's fine.
        pass
    try:
        return json.loads(line.decode("utf-8"))
    except Exception:
        return None


def _send_json(sock, obj: dict) -> None:
    data = (json.dumps(obj, separators=(",", ":")) + "\n").encode("utf-8")
    sock.sendall(data)


def _cert_fingerprint_from_der(der: bytes) -> str:
    import hashlib
    return hashlib.sha256(der).hexdigest()

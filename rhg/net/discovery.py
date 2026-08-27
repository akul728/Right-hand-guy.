"""mDNS-based peer discovery.

We use zeroconf to advertise and browse `_rhg-sync._tcp.local.`. The
service TXT record carries our device fingerprint and display name so
peers can decide whether to trust us on first contact.
"""
from __future__ import annotations

import socket
import threading
from dataclasses import dataclass, field
from typing import Callable, Optional

from zeroconf import (
    IPVersion,
    ServiceBrowser,
    ServiceInfo,
    ServiceListener,
    Zeroconf,
)

from rhg.config import APP_ID, MDNS_SERVICE_NAME, MDNS_SERVICE_TYPE
from rhg.crypto.envelope import device_fingerprint, short_id


@dataclass
class DiscoveredPeer:
    peer_id: str
    name: str
    host: str
    port: int
    addresses: list[str] = field(default_factory=list)
    fingerprint: str = ""


class _Listener(ServiceListener):
    def __init__(self, on_change: Callable[[], None]):
        self._on_change = on_change
        self.peers: dict[str, DiscoveredPeer] = {}

    def _consume(self, zc: Zeroconf, type_: str, name: str) -> None:
        info = zc.get_service_info(type_, name)
        if info is None:
            return
        # Our own service is included in browse results; we filter it
        # out by matching the short id.
        try:
            txt = {k.decode(): v.decode(errors="ignore") for k, v in (info.properties or {}).items()}
        except Exception:
            txt = {}
        fp = txt.get("fp", "")
        if fp and fp == short_id():
            return
        # Some zeroconf versions give us a single .name plus a properties dict;
        # addresses may need a separate lookup.
        addrs: list[str] = []
        if info.addresses:
            for a in info.addresses:
                try:
                    addrs.append(socket.inet_ntoa(a))
                except Exception:
                    pass
        try:
            host = socket.gethostbyname(info.server) if info.server else ""
        except Exception:
            host = ""
        display = txt.get("name") or name.split(".")[0]
        pid = txt.get("pid") or fp[:8] or name.split(".")[0]
        self.peers[pid] = DiscoveredPeer(
            peer_id=pid,
            name=display,
            host=host,
            port=info.port,
            addresses=addrs or ([host] if host else []),
            fingerprint=fp,
        )

    def update_service(self, zc: Zeroconf, type_: str, name: str) -> None:
        self._consume(zc, type_, name)
        self._on_change()

    def remove_service(self, zc: Zeroconf, type_: str, name: str) -> None:
        # Best-effort: try to identify which peer left by name prefix.
        for pid, peer in list(self.peers.items()):
            if peer.name and name.startswith(peer.name):
                self.peers.pop(pid, None)
                break
        self._on_change()

    def add_service(self, zc: Zeroconf, type_: str, name: str) -> None:
        self._consume(zc, type_, name)
        self._on_change()


class DiscoveryService:
    """Run mDNS in the background; expose a snapshot of peers on demand."""

    def __init__(self) -> None:
        self._zc: Optional[Zeroconf] = None
        self._browser: Optional[ServiceBrowser] = None
        self._listener = _Listener(self._notify)
        self._info: Optional[ServiceInfo] = None
        self._lock = threading.Lock()
        self._port: int = 0

    def _notify(self) -> None:
        # Hook for UI refresh; we just keep the snapshot fresh.
        pass

    def start(self, port: int, display_name: str) -> None:
        with self._lock:
            if self._zc is not None:
                return
            self._zc = Zeroconf(ip_version=IPVersion.All)
            self._port = port
            fp = device_fingerprint()
            pid = short_id()
            host = socket.gethostname()
            props = {
                "name": display_name.encode(),
                "fp": fp.encode(),
                "pid": pid.encode(),
                "app": APP_ID.encode(),
            }
            self._info = ServiceInfo(
                MDNS_SERVICE_TYPE,
                f"{MDNS_SERVICE_NAME}.{pid}.",
                addresses=[socket.inet_aton("127.0.0.1")],
                port=port,
                properties=props,
                server=f"{host}.local.",
            )
            self._zc.register_service(self._info, allow_name_conflict=True)
            self._browser = ServiceBrowser(self._zc, MDNS_SERVICE_TYPE, self._listener)

    def stop(self) -> None:
        with self._lock:
            if self._zc is None:
                return
            try:
                if self._info is not None:
                    self._zc.unregister_service(self._info)
            except Exception:
                pass
            try:
                if self._browser is not None:
                    self._browser.cancel()
            except Exception:
                pass
            try:
                self._zc.close()
            except Exception:
                pass
            self._zc = None
            self._browser = None
            self._info = None

    def peers(self) -> list[DiscoveredPeer]:
        return list(self._listener.peers.values())

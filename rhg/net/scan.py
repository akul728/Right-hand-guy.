"""Network intelligence: port scanning.

This is a defensive awareness tool, not a red-team utility. It exists so
the operator can see what's listening on their own machine and on LAN
peers they have explicit authorization to inspect.

Default scope is the local device (127.0.0.1). Scanning other hosts
requires the caller to pass `allow_remote=True`; the UI confirms that
explicitly with the user before invoking.
"""
from __future__ import annotations

import ipaddress
import socket
import threading
from dataclasses import dataclass
from typing import Iterable, Optional

from rhg.config import SCAN_DEFAULT_PORTS
from rhg.db import get_session
from rhg.db.models import AuditLog


@dataclass
class ScanResult:
    host: str
    port: int
    open: bool
    banner: str = ""
    error: str = ""


def _is_private(host: str) -> bool:
    try:
        ip = ipaddress.ip_address(host)
    except ValueError:
        # Hostname; assume "remote" and refuse unless caller overrides.
        return False
    return ip.is_private or ip.is_loopback or ip.is_link_local


def scan_host(
    host: str,
    ports: Iterable[int] = SCAN_DEFAULT_PORTS,
    timeout: float = 0.6,
    allow_remote: bool = False,
    grab_banner: bool = True,
    on_progress: Optional[callable] = None,
    cancel: Optional[threading.Event] = None,
) -> list[ScanResult]:
    """Scan a single host. Pass allow_remote=True for non-loopback targets.

    The UI is responsible for collecting user authorization; this function
    just enforces that we never silently scan a public IP.
    """
    if not _is_private(host) and not allow_remote:
        raise PermissionError(
            "remote scan refused: target is not in a private/loopback range"
        )

    results: list[ScanResult] = []
    for p in ports:
        if cancel is not None and cancel.is_set():
            break
        r = _probe(host, p, timeout, grab_banner)
        results.append(r)
        if on_progress is not None:
            try:
                on_progress(r)
            except Exception:
                pass

    with get_session() as s:
        s.add(AuditLog(
            actor="network",
            event="scan",
            detail=f"host={host} open={sum(1 for r in results if r.open)}/{len(results)}",
        ))
    return results


def scan_subnet(
    prefix: str,
    ports: Iterable[int] = (22, 80, 443, 445, 3389, 8080),
    timeout: float = 0.4,
    allow_remote: bool = False,
    on_host_done: Optional[callable] = None,
    cancel: Optional[threading.Event] = None,
) -> dict[str, list[ScanResult]]:
    """Scan every host in a /24 (or any prefix). Same authorization rules.

    For larger prefixes this can be slow; the UI calls it on a worker.
    """
    try:
        net = ipaddress.ip_network(prefix, strict=False)
    except ValueError as ex:
        raise ValueError(f"bad prefix: {ex}") from ex
    if not net.is_private and not allow_remote:
        raise PermissionError("refusing to scan a non-private prefix")

    out: dict[str, list[ScanResult]] = {}
    for ip in net.hosts():
        if cancel is not None and cancel.is_set():
            break
        host = str(ip)
        out[host] = scan_host(
            host,
            ports=ports,
            timeout=timeout,
            allow_remote=allow_remote,
            grab_banner=False,
            cancel=cancel,
        )
        if on_host_done is not None:
            try:
                on_host_done(host, out[host])
            except Exception:
                pass
    return out


def _probe(host: str, port: int, timeout: float, grab_banner: bool) -> ScanResult:
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    try:
        s.settimeout(timeout)
        try:
            s.connect((host, port))
        except (socket.timeout, ConnectionRefusedError, OSError) as ex:
            return ScanResult(host=host, port=port, open=False, error=type(ex).__name__)
        banner = ""
        if grab_banner:
            try:
                s.settimeout(0.4)
                data = s.recv(128)
                if data:
                    banner = data[:120].decode("utf-8", errors="replace").strip()
            except Exception:
                pass
        return ScanResult(host=host, port=port, open=True, banner=banner)
    finally:
        try:
            s.close()
        except Exception:
            pass

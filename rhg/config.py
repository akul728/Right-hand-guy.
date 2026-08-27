"""Runtime configuration constants."""
from __future__ import annotations

# App identity used in service announcements (LAN sync) and TLS SANs.
APP_ID = "right-hand-guy"

# mDNS service type for peer discovery.
MDNS_SERVICE_TYPE = "_rhg-sync._tcp.local."

# mDNS service name prefix; we append a per-device suffix at runtime.
MDNS_SERVICE_NAME = "Right-Hand Guy"

# TCP port we listen on for incoming peer sync requests.
SYNC_LISTEN_PORT = 0  # 0 = ephemeral; real value is set in sync.py

# Default port scan target: this device only.
SCAN_DEFAULT_TARGET = "127.0.0.1"
SCAN_DEFAULT_PORTS = (
    22, 53, 80, 139, 443, 445, 3389, 5353, 5900, 8000, 8080, 8443, 9200,
)

# How many historical samples to retain for the dashboard.
DASHBOARD_HISTORY = 240

# Soft cap on the in-memory metric buffer to keep UI snappy.
DASHBOARD_BUFFER_MAX = 1200

"""Device identity for mutual TLS.

Each installation has a self-signed cert + key. When two devices pair,
they exchange fingerprints (SHA-256 of DER cert) and store them in
`trusted_peers/`. On subsequent connections we require the peer cert to
match a trusted fingerprint (TOFU).
"""
from __future__ import annotations

import datetime
import hashlib
import socket
from pathlib import Path

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID

from rhg.paths import device_cert_path, device_key_path, trusted_peers_dir


def _hostname() -> str:
    try:
        return socket.gethostname()
    except Exception:
        return "unknown"


def ensure_device_identity() -> tuple[Path, Path]:
    cert = device_cert_path()
    key = device_key_path()
    if cert.exists() and key.exists():
        return cert, key

    key_obj = rsa.generate_private_key(public_exponent=65537, key_size=3072)
    with open(key, "wb") as fh:
        fh.write(
            key_obj.private_bytes(
                encoding=serialization.Encoding.PEM,
                format=serialization.PrivateFormat.PKCS8,
                encryption_algorithm=serialization.NoEncryption(),
            )
        )

    subject = issuer = x509.Name(
        [
            x509.NameAttribute(NameOID.ORGANIZATION_NAME, "Right-Hand Guy"),
            x509.NameAttribute(NameOID.COMMON_NAME, _hostname()),
        ]
    )
    now = datetime.datetime.now(datetime.timezone.utc)
    cert_obj = (
        x509.CertificateBuilder()
        .subject_name(subject)
        .issuer_name(issuer)
        .public_key(key_obj.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now - datetime.timedelta(minutes=5))
        .not_valid_after(now + datetime.timedelta(days=365 * 5))
        .add_extension(
            x509.SubjectAlternativeName(
                [
                    x509.DNSName(_hostname()),
                    x509.DNSName("localhost"),
                ]
            ),
            critical=False,
        )
        .sign(key_obj, hashes.SHA256())
    )
    with open(cert, "wb") as fh:
        fh.write(cert_obj.public_bytes(serialization.Encoding.PEM))
    return cert, key


def device_fingerprint() -> str:
    """Stable hex fingerprint of this device's cert."""
    cert, _ = ensure_device_identity()
    with open(cert, "rb") as fh:
        der = x509.load_pem_x509_certificate(fh.read()).public_bytes(
            serialization.Encoding.DER
        )
    return hashlib.sha256(der).hexdigest()


def peer_fingerprint_path(peer_id: str) -> Path:
    return trusted_peers_dir() / f"{peer_id}.fingerprint"


def remember_peer(peer_id: str, fingerprint: str) -> None:
    peer_fingerprint_path(peer_id).write_text(fingerprint, encoding="utf-8")


def trusted_peer(peer_id: str) -> str | None:
    p = peer_fingerprint_path(peer_id)
    return p.read_text(encoding="utf-8").strip() if p.exists() else None


def short_id() -> str:
    return device_fingerprint()[:8]

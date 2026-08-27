"""Smoke tests: crypto round-trip, DB round-trip, auth round-trip.

These do not require PyQt and can be run as `python -m unittest tests/test_smoke.py`.
"""
from __future__ import annotations

import os
import sys
import tempfile
import unittest
from pathlib import Path

# Allow `python tests/test_smoke.py` from project root.
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from rhg.crypto.kdf import derive_master_key, generate_salt, kdf_parameters
from rhg.crypto.vault import VaultCipher


class CryptoTests(unittest.TestCase):
    def test_kdf_is_deterministic_with_same_salt(self) -> None:
        salt = generate_salt()
        p = kdf_parameters()
        a = derive_master_key("hunter22", salt, p)
        b = derive_master_key("hunter22", salt, p)
        self.assertEqual(a, b)
        self.assertEqual(len(a), 32)

    def test_kdf_differs_with_different_salt(self) -> None:
        p = kdf_parameters()
        a = derive_master_key("hunter22", generate_salt(), p)
        b = derive_master_key("hunter22", generate_salt(), p)
        self.assertNotEqual(a, b)

    def test_kdf_differs_with_different_password(self) -> None:
        salt = generate_salt()
        p = kdf_parameters()
        a = derive_master_key("hunter22", salt, p)
        b = derive_master_key("hunter23", salt, p)
        self.assertNotEqual(a, b)

    def test_vault_round_trip(self) -> None:
        p = kdf_parameters()
        key = derive_master_key("correct horse battery staple", generate_salt(), p)
        c = VaultCipher.from_master(key)
        msg = b"the quick brown fox jumps over the lazy dog" * 100
        blob = c.encrypt_bytes(msg)
        self.assertTrue(blob.startswith(b"RHG1"))
        out = c.decrypt_bytes(blob)
        self.assertEqual(out, msg)

    def test_vault_tamper_detection(self) -> None:
        p = kdf_parameters()
        key = derive_master_key("correct horse battery staple", generate_salt(), p)
        c = VaultCipher.from_master(key)
        blob = bytearray(c.encrypt_bytes(b"hello world"))
        blob[-1] ^= 0x01  # flip a bit in the tag
        with self.assertRaises(Exception):
            c.decrypt_bytes(bytes(blob))

    def test_wrong_key_cannot_decrypt(self) -> None:
        p = kdf_parameters()
        k1 = derive_master_key("alpha", generate_salt(), p)
        k2 = derive_master_key("bravo", generate_salt(), p)
        blob = VaultCipher.from_master(k1).encrypt_bytes(b"secret")
        with self.assertRaises(Exception):
            VaultCipher.from_master(k2).decrypt_bytes(blob)

    def test_large_payload(self) -> None:
        """Round-trip a payload larger than any internal buffer."""
        p = kdf_parameters()
        key = derive_master_key("hunter22", generate_salt(), p)
        c = VaultCipher.from_master(key)
        msg = os.urandom(2 * 1024 * 1024)  # 2 MiB random
        blob = c.encrypt_bytes(msg)
        self.assertEqual(c.decrypt_bytes(blob), msg)

    def test_empty_payload(self) -> None:
        p = kdf_parameters()
        key = derive_master_key("hunter22", generate_salt(), p)
        c = VaultCipher.from_master(key)
        blob = c.encrypt_bytes(b"")
        self.assertEqual(c.decrypt_bytes(blob), b"")


class DbTests(unittest.TestCase):
    def test_db_bootstrap_and_login(self) -> None:
        # Redirect data dir to a tempdir for the test.
        from rhg import paths
        tmp = Path(tempfile.mkdtemp(prefix="rhg-test-"))
        self.addCleanup(lambda: _rm(tmp))
        # Monkey-patch the path functions.
        original_root = paths._platform_root
        paths._platform_root = lambda: tmp  # type: ignore[assignment]
        self.addCleanup(lambda: setattr(paths, "_platform_root", original_root))

        # Reset module-level state.
        from rhg.db import engine as eng_mod
        eng_mod._engine = None
        eng_mod._SessionLocal = None
        self.addCleanup(lambda: setattr(eng_mod, "_engine", None))
        self.addCleanup(lambda: setattr(eng_mod, "_SessionLocal", None))

        from rhg.auth import bootstrap_user, login
        from rhg.db import init_db
        init_db()
        u = bootstrap_user("operator", "hunter22!!", display_name="Operator")
        self.assertIsNotNone(u)
        # Bad password
        self.assertFalse(login("operator", "wrong").ok)
        # Good password
        r = login("operator", "hunter22!!")
        self.assertTrue(r.ok)
        self.assertIsNotNone(r.cipher)

        # The cipher should be able to round-trip data.
        blob = r.cipher.encrypt_bytes(b"top secret")
        self.assertEqual(r.cipher.decrypt_bytes(blob), b"top secret")


class ScanTests(unittest.TestCase):
    def test_scan_self_loopback(self) -> None:
        from rhg.net.scan import scan_host
        # We can always scan 127.0.0.1; there may or may not be a listener
        # on a given port, but the call must not raise.
        results = scan_host("127.0.0.1", ports=(1, 2, 3), timeout=0.2)
        self.assertEqual(len(results), 3)
        for r in results:
            self.assertEqual(r.host, "127.0.0.1")

    def test_scan_refuses_public_ip(self) -> None:
        from rhg.net.scan import scan_host
        with self.assertRaises(PermissionError):
            scan_host("8.8.8.8", ports=(80,), allow_remote=False)

    def test_scan_allows_with_consent(self) -> None:
        from rhg.net.scan import scan_host
        # We do not actually reach the network here; the function should
        # accept a private target without raising PermissionError.
        # If the call hangs it would be a different bug, so we cap timeout.
        try:
            scan_host("192.168.255.1", ports=(65000,), timeout=0.1, allow_remote=True)
        except PermissionError:
            self.fail("private target with allow_remote=True should not raise PermissionError")


class SyncTests(unittest.TestCase):
    """Spin up an in-process SyncServer and exercise the wire protocol."""

    def setUp(self) -> None:
        # Redirect data + identity paths to a tempdir so the test does
        # not collide with the real device identity.
        from rhg import paths
        self._tmp = Path(tempfile.mkdtemp(prefix="rhg-sync-"))
        # Pre-create the identity subdir so ensure_device_identity()
        # can write the cert + key.
        (self._tmp / "identity").mkdir(parents=True, exist_ok=True)
        (self._tmp / "identity" / "trusted_peers").mkdir(parents=True, exist_ok=True)
        (self._tmp / "vault").mkdir(parents=True, exist_ok=True)
        # Patch the path helpers.
        self._orig_root = paths._platform_root
        paths._platform_root = lambda: self._tmp  # type: ignore[assignment]

        # The envelope module imported the *functions* at import time, so
        # patching `paths.device_cert_path` alone doesn't help. Re-import
        # the names from `rhg.paths` so the live binding is used.
        import rhg.crypto.envelope as env
        import rhg.net.sync as net_sync
        from rhg import paths
        env.device_cert_path = paths.device_cert_path
        env.device_key_path = paths.device_key_path
        env.trusted_peers_dir = paths.trusted_peers_dir
        net_sync.device_cert_path = paths.device_cert_path
        net_sync.device_key_path = paths.device_key_path
        net_sync.trusted_peer = env.trusted_peer
        net_sync.remember_peer = env.remember_peer

        # Reset DB engine (the test wants a clean DB).
        from rhg.db import engine as eng_mod
        eng_mod._engine = None
        eng_mod._SessionLocal = None
        self._server = None

    def tearDown(self) -> None:
        from rhg import paths
        paths._platform_root = self._orig_root  # type: ignore[assignment]
        try:
            if self._server is not None:
                self._server.stop()
        except Exception:
            pass
        import shutil
        shutil.rmtree(self._tmp, ignore_errors=True)

    def test_list_and_push_round_trip(self) -> None:
        from rhg.net.sync import SyncServer, sync_list, sync_push
        from rhg.db import init_db, get_session
        from rhg.db.models import VaultItem, SyncLog
        from rhg.paths import vault_dir
        from sqlalchemy import select

        init_db()
        # Seed a vault item. The blob content doesn't matter for the
        # sync protocol — the server stores whatever it receives.
        rel = "hello.txt"
        target = vault_dir() / rel
        target.write_bytes(b"encrypted-blob-placeholder")
        with get_session() as s:
            item = VaultItem(
                rel_path=rel,
                display_name="hello.txt",
                size_bytes=target.stat().st_size,
                mime_hint="text/plain",
            )
            s.add(item)
            s.flush()
            item_id = item.id

        self._server = SyncServer()
        self._server.start()
        port = self._server.port

        # 1) list
        res = sync_list("127.0.0.1", port)
        self.assertTrue(res.ok, res.detail)
        self.assertEqual(len(res.items), 1)
        self.assertEqual(res.items[0]["rel_path"], rel)

        # 2) push
        with get_session() as s:
            item = s.get(VaultItem, item_id)
            res = sync_push("127.0.0.1", port, item)
        self.assertTrue(res.ok, res.detail)

        # 3) After a push, the server should have recorded the transfer.
        with get_session() as s:
            logs = s.scalars(select(SyncLog)).all()
        self.assertGreaterEqual(len(logs), 1)


def _rm(p: Path) -> None:
    import shutil
    shutil.rmtree(p, ignore_errors=True)


if __name__ == "__main__":
    unittest.main()

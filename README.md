# Right-Hand Guy

A desktop app for sensitive data management in remote environments. It
keeps an encrypted vault, a real-time dashboard, and a small LAN sync
story in one tool.

> Read this whole README before you trust it with real data. The
> project is at version 0.1 — the security primitives are sound but the
> product surface is still small.

---

## What it does

- **Encrypted vault.** Files and notes you add are encrypted on disk with
  AES-256-GCM. Each file has its own random data-encryption key (DEK),
  wrapped by a key-encryption key (KEK) derived from your master key.
  The master key is held only in memory while the vault is unlocked.
- **Real-time dashboard.** CPU, memory, network throughput, and vault
  size, sampled once per second and shown as live charts.
- **LAN sync.** Discover other Right-Hand Guy devices on your local
  network via mDNS, pair them on first contact, and push/pull encrypted
  blobs over mutual TLS with fingerprint pinning (TOFU).
- **Network intelligence.** Inspect your own open ports (default) and
  optionally scan a private subnet (requires explicit confirmation).
- **Local auth.** One operator account, bcrypt password verification,
  master key derived via Argon2id (with scrypt fallback).

Everything is offline. The app makes no outbound network calls.

---

## Visual design

- Flat, no gradients, hairline borders.
- System font stack; tabular figures for numbers.
- Single desaturated teal accent; muted red/green/amber for status.
- The look is deliberately quiet — it's a tool, not a marketing site.

---

## Run

```bash
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python run.py
```

On first run, you'll be asked to create the operator account. The
password you choose derives the master key — **there is no recovery
mechanism**. Don't lose it.

## Test

```bash
python -m unittest tests/test_smoke.py
```

## Project layout

```
run.py                 entry point
rhg/
  app.py               QApplication setup
  config.py            constants
  paths.py             data dir, db path, vault dir
  theme.py             QSS + palette
  crypto/              KDF, file encryption, device identity
  db/                  SQLAlchemy engine + models
  auth/                password hashing, session state
  net/                 mDNS discovery, sync, port scan
  workers/             background metrics source
  ui/                  PyQt widgets (main window + panels)
tests/                 smoke tests
```

## Security model — short version

| Concern              | Mechanism                                          |
| -------------------- | -------------------------------------------------- |
| Password storage     | bcrypt (12 rounds), SHA-256 pre-hash to lift 72B limit |
| Master key           | Argon2id (64 MiB, t=3, p=1) — scrypt fallback     |
| File encryption      | AES-256-GCM, random 12-byte nonce per operation    |
| Per-file keys        | Random 32-byte DEK, wrapped by KEK = HKDF(master)  |
| Transport (LAN sync) | TLS 1.3, mutual auth, fingerprint pinning (TOFU)  |
| Authorisation        | Local operator account, no remote auth surface     |

## What this project is **not**

- Not a multi-user system. The schema leaves room for it, but the UI is
  single-operator.
- Not a password manager. The vault stores files; it doesn't integrate
  with browsers.
- Not a cloud sync client. LAN only.
- Not a vulnerability scanner. The port scanner is self-only by default
  and only scans private ranges with explicit confirmation.
- Not a red-team tool. Don't use the network panel to scan networks you
  don't own.

## Known limitations

- Rotating the master password does not yet re-wrap existing file DEKs.
  A future version will either re-wrap on the fly or require a re-encrypt
  pass. For now, change password with caution.
- The sync protocol is "encrypted blob exchange" — both sides see the
  ciphertext. A true end-to-end mode would derive a shared secret from
  the paired device fingerprints; that's on the roadmap.
- No background indexing of vault contents. Search by name only.

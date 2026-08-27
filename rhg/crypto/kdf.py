"""Key derivation.

We use Argon2id as the password-based KDF. The parameters here are tuned
for interactive logins (target ~250ms on a modern laptop). They are not
meant to be the strongest possible — we prefer users being willing to log
in over theoretical strength that the laptop can't afford to compute.

If argon2-cffi is not installed we fall back to scrypt (from PyCryptodome
via hashlib), which is in the Python stdlib-equivalent. That's still a
sensible KDF, just slightly different parameter guidance.
"""
from __future__ import annotations

import hashlib
import os
import secrets

# Argon2id parameters: memory_cost in KiB, time_cost in iterations, parallelism.
# 64 MiB / 3 iter / 1 lane is the OWASP "Argon2id v2" interactive recommendation.
ARGON2_TIME_COST = 3
ARGON2_MEMORY_COST = 64 * 1024
ARGON2_PARALLELISM = 1
MASTER_KEY_LEN = 32  # 256-bit master key

# scrypt fallback parameters.
SCRYPT_N = 2 ** 17
SCRYPT_R = 8
SCRYPT_P = 1


def generate_salt(n: int = 16) -> bytes:
    return secrets.token_bytes(n)


def random_bytes(n: int) -> bytes:
    """CSPRNG bytes (uses os.urandom under the hood)."""
    return os.urandom(n)


def kdf_parameters() -> dict:
    """The KDF parameters as a dict suitable for storage in the DB.

    Storing the parameters next to the salt lets us upgrade them later
    without breaking existing vaults — on successful login we re-derive
    with new params and overwrite.
    """
    try:
        from importlib.metadata import version as _pkg_version
        _v = _pkg_version("argon2-cffi")
    except Exception:
        _v = "unknown"
    try:
        import argon2  # noqa: F401
        return {
            "kdf": "argon2id",
            "version": _v,
            "time_cost": ARGON2_TIME_COST,
            "memory_cost": ARGON2_MEMORY_COST,
            "parallelism": ARGON2_PARALLELISM,
            "key_len": MASTER_KEY_LEN,
        }
    except Exception:
        return {
            "kdf": "scrypt",
            "n": SCRYPT_N,
            "r": SCRYPT_R,
            "p": SCRYPT_P,
            "key_len": MASTER_KEY_LEN,
        }


def derive_master_key(password: str, salt: bytes, params: dict | None = None) -> bytes:
    """Derive a 256-bit master key from a password.

    The result is *not* stored; it is held in memory while the session is
    unlocked and zeroised on lock.
    """
    pwd_bytes = password.encode("utf-8")
    params = params or kdf_parameters()
    kdf = params.get("kdf", "argon2id")
    if kdf == "argon2id":
        try:
            from argon2.low_level import hash_secret_raw, Type  # type: ignore
            return hash_secret_raw(
                secret=pwd_bytes,
                salt=salt,
                time_cost=int(params.get("time_cost", ARGON2_TIME_COST)),
                memory_cost=int(params.get("memory_cost", ARGON2_MEMORY_COST)),
                parallelism=int(params.get("parallelism", ARGON2_PARALLELISM)),
                hash_len=int(params.get("key_len", MASTER_KEY_LEN)),
                type=Type.ID,
            )
        except Exception:
            # fall through to scrypt
            pass
    # scrypt fallback
    n = int(params.get("n", SCRYPT_N))
    r = int(params.get("r", SCRYPT_R))
    p = int(params.get("p", SCRYPT_P))
    return hashlib.scrypt(
        pwd_bytes,
        salt=salt,
        n=n, r=r, p=p,
        dklen=int(params.get("key_len", MASTER_KEY_LEN)),
    )

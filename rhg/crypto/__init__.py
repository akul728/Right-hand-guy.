"""Crypto subpackage — key derivation, file encryption, device identity."""
from rhg.crypto.kdf import (
    derive_master_key,
    generate_salt,
    kdf_parameters,
    random_bytes,
)
from rhg.crypto.vault import (
    VaultCipher,
    encrypt_file_to_blob,
    decrypt_blob_to_file,
)

__all__ = [
    "derive_master_key",
    "generate_salt",
    "kdf_parameters",
    "random_bytes",
    "VaultCipher",
    "encrypt_file_to_blob",
    "decrypt_blob_to_file",
]

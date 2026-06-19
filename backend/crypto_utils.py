"""
crypto_utils.py — AES-256-GCM encryption helpers for file-at-rest encryption.

Each file gets its own random 256-bit data key. That data key is itself
encrypted ("wrapped") with a per-user key derived from the user's account
secret, so compromising one file's key never exposes another file's key,
and nothing is ever stored as plaintext key material.
"""
import os
import hashlib
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

NONCE_SIZE = 12  # 96-bit nonce, standard for GCM


def derive_user_key(user_secret: str, salt: bytes) -> bytes:
    """Derive a 256-bit key-wrapping key from the user's secret using PBKDF2."""
    return hashlib.pbkdf2_hmac("sha256", user_secret.encode(), salt, 200_000, dklen=32)


def generate_data_key() -> bytes:
    """Generate a fresh random 256-bit key for encrypting one file."""
    return AESGCM.generate_key(bit_length=256)


def aes_gcm_encrypt(key: bytes, plaintext: bytes, associated_data: bytes = b"") -> tuple[bytes, bytes]:
    """Encrypt with AES-256-GCM. Returns (nonce, ciphertext_with_tag)."""
    aesgcm = AESGCM(key)
    nonce = os.urandom(NONCE_SIZE)
    ciphertext = aesgcm.encrypt(nonce, plaintext, associated_data)
    return nonce, ciphertext


def aes_gcm_decrypt(key: bytes, nonce: bytes, ciphertext: bytes, associated_data: bytes = b"") -> bytes:
    """Decrypt with AES-256-GCM. Raises InvalidTag if tampered or wrong key."""
    aesgcm = AESGCM(key)
    return aesgcm.decrypt(nonce, ciphertext, associated_data)


def wrap_data_key(user_key: bytes, data_key: bytes) -> tuple[bytes, bytes]:
    """Encrypt a file's data key under the user's key-wrapping key."""
    return aes_gcm_encrypt(user_key, data_key)


def unwrap_data_key(user_key: bytes, nonce: bytes, wrapped: bytes) -> bytes:
    """Decrypt a file's data key using the user's key-wrapping key."""
    return aes_gcm_decrypt(user_key, nonce, wrapped)

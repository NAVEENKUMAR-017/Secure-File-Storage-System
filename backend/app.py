"""
app.py — SecureVault backend

Auth flow:
  1. POST /api/auth/signup        -> create account (password hashed)
  2. POST /api/auth/login         -> verify password, send email OTP
  3. POST /api/auth/verify-otp    -> verify OTP, issue JWT session token

File flow (all require Authorization: Bearer <jwt>):
  4. POST   /api/files            -> upload + encrypt a file
  5. GET    /api/files            -> list current user's files (metadata only)
  6. GET    /api/files/<id>       -> download + decrypt a file
  7. DELETE /api/files/<id>       -> delete a file
"""
import os
import io
import time
import uuid
import base64
from functools import wraps

from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
from werkzeug.security import generate_password_hash, check_password_hash
import jwt

from db import UserStore, FileStore
from otp_utils import generate_otp, verify_otp, send_otp_email
from crypto_utils import (
    derive_user_key, generate_data_key,
    aes_gcm_encrypt, aes_gcm_decrypt,
    wrap_data_key, unwrap_data_key,
)

app = Flask(__name__)
CORS(app)

JWT_SECRET = os.environ.get("JWT_SECRET", "dev-secret-change-in-production")
JWT_ALGO = "HS256"
JWT_TTL_SECONDS = 60 * 60 * 8  # 8 hour session

STORAGE_DIR = os.path.join(os.path.dirname(__file__), "storage")
os.makedirs(STORAGE_DIR, exist_ok=True)

MAX_FILE_SIZE = 25 * 1024 * 1024  # 25 MB


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def b64e(data: bytes) -> str:
    return base64.b64encode(data).decode()


def b64d(data: str) -> bytes:
    return base64.b64decode(data)


def issue_jwt(user_id: str, email: str) -> str:
    payload = {"sub": user_id, "email": email, "exp": time.time() + JWT_TTL_SECONDS}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGO)


def require_auth(f):
    @wraps(f)
    def wrapper(*args, **kwargs):
        header = request.headers.get("Authorization", "")
        if not header.startswith("Bearer "):
            return jsonify({"error": "Missing or invalid Authorization header"}), 401
        token = header.split(" ", 1)[1]
        try:
            payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGO])
        except jwt.ExpiredSignatureError:
            return jsonify({"error": "Session expired, please log in again"}), 401
        except jwt.InvalidTokenError:
            return jsonify({"error": "Invalid session token"}), 401
        request.user_id = payload["sub"]
        request.user_email = payload["email"]
        return f(*args, **kwargs)
    return wrapper


def get_user_wrapping_key(user_record: dict) -> bytes:
    salt = b64d(user_record["kdf_salt"])
    return derive_user_key(user_record["password_hash"], salt)


# ---------------------------------------------------------------------------
# Auth routes
# ---------------------------------------------------------------------------

@app.post("/api/auth/signup")
def signup():
    data = request.get_json(force=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    name = (data.get("name") or "").strip()

    if not email or "@" not in email:
        return jsonify({"error": "A valid email is required"}), 400
    if len(password) < 8:
        return jsonify({"error": "Password must be at least 8 characters"}), 400
    if UserStore.get(email):
        return jsonify({"error": "An account with this email already exists"}), 409

    user_id = str(uuid.uuid4())
    salt = os.urandom(16)
    record = {
        "id": user_id,
        "email": email,
        "name": name or email.split("@")[0],
        "password_hash": generate_password_hash(password),
        "kdf_salt": b64e(salt),
        "created_at": time.time(),
    }
    UserStore.create(email, record)
    return jsonify({"message": "Account created. You can now log in."}), 201


@app.post("/api/auth/login")
def login():
    data = request.get_json(force=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    user = UserStore.get(email)
    if not user or not check_password_hash(user["password_hash"], password):
        return jsonify({"error": "Invalid email or password"}), 401

    code = generate_otp(email)
    send_otp_email(email, code)
    return jsonify({"message": "Verification code sent to your email", "email": email})


@app.post("/api/auth/verify-otp")
def verify_otp_route():
    data = request.get_json(force=True) or {}
    email = (data.get("email") or "").strip().lower()
    code = (data.get("code") or "").strip()

    if not verify_otp(email, code):
        return jsonify({"error": "Invalid or expired verification code"}), 401

    user = UserStore.get(email)
    if not user:
        return jsonify({"error": "Account not found"}), 404

    token = issue_jwt(user["id"], email)
    return jsonify({
        "token": token,
        "user": {"id": user["id"], "email": user["email"], "name": user["name"]},
    })


@app.post("/api/auth/resend-otp")
def resend_otp():
    data = request.get_json(force=True) or {}
    email = (data.get("email") or "").strip().lower()
    if not UserStore.get(email):
        return jsonify({"error": "Account not found"}), 404
    code = generate_otp(email)
    send_otp_email(email, code)
    return jsonify({"message": "A new verification code has been sent"})


# ---------------------------------------------------------------------------
# File routes
# ---------------------------------------------------------------------------

@app.post("/api/files")
@require_auth
def upload_file():
    if "file" not in request.files:
        return jsonify({"error": "No file provided"}), 400

    upload = request.files["file"]
    filename = upload.filename or "untitled"
    raw = upload.read()

    if len(raw) > MAX_FILE_SIZE:
        return jsonify({"error": f"File exceeds {MAX_FILE_SIZE // (1024*1024)} MB limit"}), 413

    user = UserStore.get(request.user_email)
    user_key = get_user_wrapping_key(user)

    # Encrypt the file content with a fresh per-file key
    data_key = generate_data_key()
    file_nonce, ciphertext = aes_gcm_encrypt(data_key, raw, associated_data=filename.encode())

    # Wrap (encrypt) that per-file key under the user's key
    key_nonce, wrapped_key = wrap_data_key(user_key, data_key)

    file_id = str(uuid.uuid4())
    disk_path = os.path.join(STORAGE_DIR, file_id + ".enc")
    with open(disk_path, "wb") as f:
        f.write(ciphertext)

    record = {
        "id": file_id,
        "owner_id": request.user_id,
        "filename": filename,
        "size_bytes": len(raw),
        "content_type": upload.content_type or "application/octet-stream",
        "uploaded_at": time.time(),
        "file_nonce": b64e(file_nonce),
        "key_nonce": b64e(key_nonce),
        "wrapped_key": b64e(wrapped_key),
        "disk_path": disk_path,
    }
    FileStore.create(file_id, record)

    return jsonify({
        "id": file_id,
        "filename": filename,
        "size_bytes": len(raw),
        "uploaded_at": record["uploaded_at"],
        "encryption": "AES-256-GCM",
    }), 201


@app.get("/api/files")
@require_auth
def list_files():
    files = FileStore.all_for_user(request.user_id)
    files.sort(key=lambda f: f["uploaded_at"], reverse=True)
    return jsonify([
        {
            "id": f["id"],
            "filename": f["filename"],
            "size_bytes": f["size_bytes"],
            "content_type": f["content_type"],
            "uploaded_at": f["uploaded_at"],
            "encryption": "AES-256-GCM",
        }
        for f in files
    ])


@app.get("/api/files/<file_id>")
@require_auth
def download_file(file_id):
    record = FileStore.get(file_id)
    if not record or record["owner_id"] != request.user_id:
        return jsonify({"error": "File not found"}), 404

    user = UserStore.get(request.user_email)
    user_key = get_user_wrapping_key(user)

    try:
        data_key = unwrap_data_key(user_key, b64d(record["key_nonce"]), b64d(record["wrapped_key"]))
        with open(record["disk_path"], "rb") as f:
            ciphertext = f.read()
        plaintext = aes_gcm_decrypt(
            data_key, b64d(record["file_nonce"]), ciphertext,
            associated_data=record["filename"].encode(),
        )
    except Exception:
        return jsonify({"error": "Decryption failed — file may be corrupted or tampered with"}), 500

    return send_file(
        io.BytesIO(plaintext),
        mimetype=record["content_type"],
        as_attachment=True,
        download_name=record["filename"],
    )


@app.delete("/api/files/<file_id>")
@require_auth
def delete_file(file_id):
    record = FileStore.get(file_id)
    if not record or record["owner_id"] != request.user_id:
        return jsonify({"error": "File not found"}), 404

    try:
        os.remove(record["disk_path"])
    except OSError:
        pass
    FileStore.delete(file_id)
    return jsonify({"message": "File deleted"})


@app.get("/api/health")
def health():
    return jsonify({"status": "ok"})


if __name__ == "__main__":
    app.run(debug=True, port=5050)

"""
db.py — Minimal JSON-file "database" for users and file metadata.

This keeps the project fully self-contained (no external DB service needed).
For a production system you'd swap this for Postgres/SQLite, but the
interface below is intentionally small so that swap would be easy.
"""
import json
import os
import threading

DATA_DIR = os.path.join(os.path.dirname(__file__), "data")
USERS_FILE = os.path.join(DATA_DIR, "users.json")
FILES_FILE = os.path.join(DATA_DIR, "files.json")

_lock = threading.Lock()


def _load(path):
    if not os.path.exists(path):
        return {}
    with open(path, "r") as f:
        return json.load(f)


def _save(path, data):
    os.makedirs(DATA_DIR, exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w") as f:
        json.dump(data, f, indent=2, default=str)
    os.replace(tmp, path)


class UserStore:
    @staticmethod
    def get(email):
        with _lock:
            return _load(USERS_FILE).get(email.lower())

    @staticmethod
    def create(email, record):
        with _lock:
            users = _load(USERS_FILE)
            users[email.lower()] = record
            _save(USERS_FILE, users)

    @staticmethod
    def update(email, record):
        UserStore.create(email, record)


class FileStore:
    @staticmethod
    def all_for_user(user_id):
        with _lock:
            files = _load(FILES_FILE)
            return [f for f in files.values() if f["owner_id"] == user_id]

    @staticmethod
    def get(file_id):
        with _lock:
            return _load(FILES_FILE).get(file_id)

    @staticmethod
    def create(file_id, record):
        with _lock:
            files = _load(FILES_FILE)
            files[file_id] = record
            _save(FILES_FILE, files)

    @staticmethod
    def delete(file_id):
        with _lock:
            files = _load(FILES_FILE)
            files.pop(file_id, None)
            _save(FILES_FILE, files)

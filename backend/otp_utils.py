"""
otp_utils.py — Email-based OTP generation and delivery.

By default OTPs are printed to the backend console (so the project runs
fully offline with zero configuration). Set SMTP_* environment variables
to actually send real emails.
"""
import os
import random
import smtplib
import time
from email.mime.text import MIMEText

OTP_TTL_SECONDS = 5 * 60
_otp_store: dict[str, tuple[str, float]] = {}  # email -> (code, expires_at)

SMTP_HOST = os.environ.get("SMTP_HOST")
SMTP_PORT = int(os.environ.get("SMTP_PORT", "587"))
SMTP_USER = os.environ.get("SMTP_USER")
SMTP_PASS = os.environ.get("SMTP_PASS")
SMTP_FROM = os.environ.get("SMTP_FROM", SMTP_USER or "noreply@securevault.local")


def generate_otp(email: str) -> str:
    code = f"{random.randint(0, 999999):06d}"
    _otp_store[email.lower()] = (code, time.time() + OTP_TTL_SECONDS)
    return code


def verify_otp(email: str, code: str) -> bool:
    entry = _otp_store.get(email.lower())
    if not entry:
        return False
    stored_code, expires_at = entry
    if time.time() > expires_at:
        _otp_store.pop(email.lower(), None)
        return False
    if stored_code != code:
        return False
    _otp_store.pop(email.lower(), None)  # one-time use
    return True


def send_otp_email(email: str, code: str):
    subject = "Your SecureVault verification code"
    body = (
        f"Your one-time verification code is: {code}\n\n"
        f"This code expires in {OTP_TTL_SECONDS // 60} minutes.\n"
        f"If you didn't request this, you can safely ignore this email."
    )

    if not SMTP_HOST:
        # Dev mode: no SMTP configured, just log it so the developer can use it.
        print(f"\n[DEV MODE] OTP for {email}: {code}\n")
        return

    msg = MIMEText(body)
    msg["Subject"] = subject
    msg["From"] = SMTP_FROM
    msg["To"] = email

    with smtplib.SMTP(SMTP_HOST, SMTP_PORT) as server:
        server.starttls()
        server.login(SMTP_USER, SMTP_PASS)
        server.sendmail(SMTP_FROM, [email], msg.as_string())

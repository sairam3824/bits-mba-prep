"""Sign-in: password hashing, sessions, and the FastAPI dependencies that
guard the API. Same design as TA_Project: a random session token in an
HttpOnly cookie, only its SHA-256 stored in the database.

Roles: admin (everything), faculty (publishes recommendations), contributor
(submits interview experiences), student (reads, which needs no sign-in).
"""
import hashlib
import hmac
import secrets
from datetime import datetime, timedelta

from fastapi import Depends, HTTPException, Request
from sqlalchemy import text

from .config import LOGIN_LOCK_MINUTES, LOGIN_MAX_FAILURES, SESSION_IDLE_MINUTES, SESSION_MAX_HOURS
from .db import engine

COOKIE = "mba_prep_session"
ROLES = ("admin", "faculty", "contributor", "student")
_TOUCH_EVERY = timedelta(seconds=60)

# --------------------------------------------------------------- passwords

_N, _R, _P = 2 ** 14, 8, 1


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=_N, r=_R, p=_P, dklen=32)
    return f"scrypt${_N}${_R}${_P}${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str | None) -> bool:
    try:
        scheme, n, r, p, salt, digest = (stored or "").split("$")
        if scheme != "scrypt":
            return False
        got = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt),
                             n=int(n), r=int(r), p=int(p), dklen=len(bytes.fromhex(digest)))
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(got.hex(), digest)


# checked when the email does not exist, so timing gives nothing away
DUMMY_HASH = hash_password(secrets.token_urlsafe(16))


def password_problem(password: str, email: str = "") -> str | None:
    if len(password) < 8:
        return "Password must be at least 8 characters."
    if len(password) > 200:
        return "Password is too long."
    if email and password.lower() == email.lower():
        return "Password must not be the same as the email."
    return None


# ---------------------------------------------------------------- audit log

def audit(conn, event: str, *, user=None, email=None, detail=None, ip=None):
    conn.execute(
        text("INSERT INTO audit_log (at, user_id, email, event, detail, ip) VALUES (:at, :uid, :em, :ev, :d, :ip)"),
        {"at": datetime.now(), "uid": user["id"] if user else None,
         "em": ((user["email"] if user else email) or "")[:191], "ev": event,
         "d": (detail or "")[:500] or None, "ip": ip},
    )


def client_ip(request: Request) -> str | None:
    # uvicorn --proxy-headers already puts Nginx's X-Forwarded-For here
    return request.client.host if request.client else None


# ---------------------------------------------------------------- sessions

def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def create_session(conn, user_id: int, request: Request) -> str:
    token = secrets.token_urlsafe(32)
    now = datetime.now()
    conn.execute(
        text("INSERT INTO app_session (token_hash, user_id, created_at, last_seen_at, expires_at, ip, user_agent) "
             "VALUES (:h, :u, :now, :now, :exp, :ip, :ua)"),
        {"h": token_hash(token), "u": user_id, "now": now,
         "exp": now + timedelta(hours=SESSION_MAX_HOURS), "ip": client_ip(request),
         "ua": (request.headers.get("user-agent") or "")[:255]},
    )
    return token


def purge_dead_sessions(conn):
    now = datetime.now()
    conn.execute(
        text("DELETE FROM app_session WHERE expires_at < :now OR last_seen_at < :idle"),
        {"now": now, "idle": now - timedelta(minutes=SESSION_IDLE_MINUTES)},
    )


def end_session(conn, token: str):
    conn.execute(text("DELETE FROM app_session WHERE token_hash = :h"), {"h": token_hash(token)})


def end_all_sessions(conn, user_id: int, keep_token: str | None = None):
    if keep_token:
        conn.execute(text("DELETE FROM app_session WHERE user_id = :u AND token_hash <> :h"),
                     {"u": user_id, "h": token_hash(keep_token)})
    else:
        conn.execute(text("DELETE FROM app_session WHERE user_id = :u"), {"u": user_id})


def set_session_cookie(response, token: str, request: Request):
    response.set_cookie(
        COOKIE, token, httponly=True, samesite="lax", path="/",
        # Secure whenever the browser reached us over HTTPS (Nginx sets X-Forwarded-Proto)
        secure=request.url.scheme == "https",
        max_age=SESSION_MAX_HOURS * 3600,
    )


def clear_session_cookie(response):
    response.delete_cookie(COOKIE, path="/")


def _session_user(request: Request) -> dict | None:
    """The signed-in user, None when there is no session, or 401 when it has ended."""
    token = request.cookies.get(COOKIE)
    if not token:
        return None
    h = token_hash(token)
    now = datetime.now()
    ended = False
    with engine.begin() as conn:
        row = conn.execute(
            text("""SELECT s.last_seen_at, s.expires_at, u.id, u.email, u.full_name, u.role, u.is_active
                    FROM app_session s JOIN app_user u ON u.id = s.user_id WHERE s.token_hash = :h"""),
            {"h": h},
        ).mappings().first()
        if row:
            idle_out = row["last_seen_at"] + timedelta(minutes=SESSION_IDLE_MINUTES) < now
            if idle_out or row["expires_at"] < now or not row["is_active"]:
                conn.execute(text("DELETE FROM app_session WHERE token_hash = :h"), {"h": h})
                ended = True
            elif now - row["last_seen_at"] > _TOUCH_EVERY:
                conn.execute(text("UPDATE app_session SET last_seen_at = :now WHERE token_hash = :h"),
                             {"now": now, "h": h})
    if not row:
        return None
    if ended:
        raise HTTPException(401, "Your session has ended. Please sign in again.")
    user = {k: row[k] for k in ("id", "email", "full_name", "role")}
    request.state.user = user
    return user


def optional_user(request: Request) -> dict | None:
    return _session_user(request)


def current_user(request: Request) -> dict:
    user = _session_user(request)
    if not user:
        raise HTTPException(401, "Please sign in.")
    return user


def require_roles(*roles: str):
    def dep(user: dict = Depends(current_user)) -> dict:
        if user["role"] not in roles:
            raise HTTPException(403, "You do not have permission to do this.")
        return user
    return dep


require_admin = require_roles("admin")


def lock_minutes_left(locked_until) -> int:
    if not locked_until:
        return 0
    left = (locked_until - datetime.now()).total_seconds()
    return max(0, -(-int(left) // 60))


def register_failure(conn, user_row) -> bool:
    """Count a wrong password; lock at LOGIN_MAX_FAILURES. user_row must have
    been read FOR UPDATE in the same transaction."""
    failures = (user_row["failed_attempts"] or 0) + 1
    locked = failures >= LOGIN_MAX_FAILURES
    conn.execute(
        text("UPDATE app_user SET failed_attempts = :f, locked_until = :lu WHERE id = :id"),
        {"f": 0 if locked else failures,
         "lu": datetime.now() + timedelta(minutes=LOGIN_LOCK_MINUTES) if locked else None,
         "id": user_row["id"]},
    )
    return locked

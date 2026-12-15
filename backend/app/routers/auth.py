"""Sign in, sign out, who am I, change my password."""
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel
from sqlalchemy import text

from .. import auth
from ..config import LOGIN_LOCK_MINUTES, LOGIN_MAX_FAILURES
from ..db import engine

router = APIRouter(prefix="/api/auth", tags=["auth"])


class LoginBody(BaseModel):
    email: str
    password: str


class PasswordBody(BaseModel):
    current_password: str
    new_password: str


def public(user) -> dict:
    return {k: user[k] for k in ("id", "email", "full_name", "role")}


# One answer for every failure, so nobody can tell which emails exist.
SIGN_IN_FAILED = (f"Wrong email or password. After {LOGIN_MAX_FAILURES} wrong attempts in a row an "
                  f"account is locked for {LOGIN_LOCK_MINUTES} minutes.")


@router.post("/login")
def login(body: LoginBody, request: Request, response: Response):
    email = body.email.strip().lower()
    ip = auth.client_ip(request)
    failed = False
    with engine.begin() as conn:
        auth.purge_dead_sessions(conn)
        user = conn.execute(
            text("SELECT id, email, full_name, role, password_hash, is_active, failed_attempts, locked_until "
                 "FROM app_user WHERE email = :e FOR UPDATE"),
            {"e": email},
        ).mappings().first()
        locked = bool(user and auth.lock_minutes_left(user["locked_until"]))
        ok = auth.verify_password(body.password, user["password_hash"] if user and user["password_hash"] else auth.DUMMY_HASH)
        if locked:
            auth.audit(conn, "login_refused_locked", user=user, ip=ip)
            failed = True
        elif not user or not ok or not user["is_active"]:
            auth.audit(conn, "login_failed", user=user, email=None if user else email, ip=ip)
            if user and user["is_active"] and not ok and auth.register_failure(conn, user):
                auth.audit(conn, "locked", user=user, ip=ip)
            failed = True
        else:
            conn.execute(
                text("UPDATE app_user SET failed_attempts = 0, locked_until = NULL, last_login_at = :now WHERE id = :id"),
                {"now": datetime.now(), "id": user["id"]},
            )
            token = auth.create_session(conn, user["id"], request)
            auth.audit(conn, "login", user=user, ip=ip)
    if failed:
        raise HTTPException(401, SIGN_IN_FAILED)
    auth.set_session_cookie(response, token, request)
    return public(user)


@router.post("/logout")
def logout(request: Request, response: Response):
    token = request.cookies.get(auth.COOKIE)
    if token:
        with engine.begin() as conn:
            auth.end_session(conn, token)
    auth.clear_session_cookie(response)
    return {"ok": True}


@router.get("/me")
def me(user: dict | None = Depends(auth.optional_user)):
    """The signed-in user, or null. Never 401, so the UI can call it on load."""
    return public(user) if user else None


@router.post("/password")
def change_password(body: PasswordBody, request: Request, user: dict = Depends(auth.current_user)):
    problem = auth.password_problem(body.new_password, user["email"])
    if problem:
        raise HTTPException(400, problem)
    with engine.begin() as conn:
        row = conn.execute(text("SELECT password_hash FROM app_user WHERE id = :id"), {"id": user["id"]}).first()
        if not auth.verify_password(body.current_password, row[0]):
            raise HTTPException(400, "Current password is wrong.")
        conn.execute(text("UPDATE app_user SET password_hash = :h WHERE id = :id"),
                     {"h": auth.hash_password(body.new_password), "id": user["id"]})
        auth.end_all_sessions(conn, user["id"], keep_token=request.cookies.get(auth.COOKIE))
        auth.audit(conn, "password_changed", user=user, ip=auth.client_ip(request))
    return {"ok": True}

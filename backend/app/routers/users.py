"""Admin-only user management (the whitelist)."""
import secrets

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from .. import auth
from ..db import engine, q

router = APIRouter(prefix="/api/users", tags=["users"], dependencies=[Depends(auth.require_admin)])


class UserIn(BaseModel):
    email: str
    role: str = "student"
    auth_provider: str = "local"
    full_name: str | None = None
    password: str | None = None


@router.get("")
def list_users():
    return [{**r, "id": str(r["id"])} for r in q(
        "SELECT id, email, role, auth_provider, full_name, is_active, created_at, last_login_at "
        "FROM app_user ORDER BY created_at DESC, id DESC")]


@router.post("")
def add_user(body: UserIn, request: Request, admin: dict = Depends(auth.current_user)):
    email = body.email.strip().lower()
    if "@" not in email:
        raise HTTPException(400, "Enter a valid email address.")
    if body.role not in auth.ROLES:
        raise HTTPException(400, f"Role must be one of: {', '.join(auth.ROLES)}.")
    # no password given: a random one is generated and returned once, for the admin to pass on
    password = body.password or secrets.token_urlsafe(9)
    problem = auth.password_problem(password, email)
    if problem:
        raise HTTPException(400, problem)
    try:
        with engine.begin() as conn:
            conn.execute(
                text("INSERT INTO app_user (email, full_name, role, auth_provider, password_hash) VALUES (:e, :n, :r, 'local', :h)"),
                {"e": email, "n": body.full_name or None, "r": body.role, "h": auth.hash_password(password)},
            )
            auth.audit(conn, "user_added", user=admin, detail=f"{email} as {body.role}", ip=auth.client_ip(request))
    except IntegrityError:
        raise HTTPException(409, f"{email} already exists.")
    return {"ok": True, "temporaryPassword": None if body.password else password}

"""Create or reset accounts from the server's command line -- needed once, to
create the first admin, before anyone can sign in.

  python backend/manage_users.py add EMAIL [--role admin] [--name "Full Name"]
  python backend/manage_users.py reset-password EMAIL
  python backend/manage_users.py list

In Docker:  docker compose exec app python backend/manage_users.py add you@bits-pilani.ac.in --role admin
The password is asked for interactively (never on the command line).
"""
import argparse
import getpass
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from sqlalchemy import text  # noqa: E402

from app import auth  # noqa: E402
from app.db import engine, ensure_schema, q  # noqa: E402


def ask_password(email: str) -> str:
    while True:
        pw = getpass.getpass("New password: ")
        problem = auth.password_problem(pw, email)
        if problem:
            print(problem)
            continue
        if getpass.getpass("Repeat password: ") != pw:
            print("The passwords do not match.")
            continue
        return pw


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    a = sub.add_parser("add")
    a.add_argument("email")
    a.add_argument("--role", default="admin", choices=auth.ROLES)
    a.add_argument("--name", default=None)
    r = sub.add_parser("reset-password")
    r.add_argument("email")
    sub.add_parser("list")
    args = p.parse_args()

    ensure_schema()
    if args.cmd == "list":
        for u in q("SELECT email, role, is_active, last_login_at FROM app_user ORDER BY email"):
            print(f"{u['email']:<40} {u['role']:<12} {'active' if u['is_active'] else 'disabled':<9} {u['last_login_at'] or '-'}")
        return

    email = args.email.strip().lower()
    with engine.begin() as conn:
        exists = conn.execute(text("SELECT id FROM app_user WHERE email = :e"), {"e": email}).first()
    if args.cmd == "add":
        if exists:
            sys.exit(f"{email} already exists -- use reset-password")
        pw = ask_password(email)
        with engine.begin() as conn:
            conn.execute(text("INSERT INTO app_user (email, full_name, role, password_hash) VALUES (:e, :n, :r, :h)"),
                         {"e": email, "n": args.name, "r": args.role, "h": auth.hash_password(pw)})
            auth.audit(conn, "user_added", email="(command line)", detail=f"{email} as {args.role}")
        print(f"created {email} ({args.role})")
    else:
        if not exists:
            sys.exit(f"no user {email}")
        pw = ask_password(email)
        with engine.begin() as conn:
            conn.execute(text("UPDATE app_user SET password_hash = :h, failed_attempts = 0, locked_until = NULL WHERE id = :id"),
                         {"h": auth.hash_password(pw), "id": exists[0]})
            auth.end_all_sessions(conn, exists[0])
            auth.audit(conn, "password_reset", email="(command line)", detail=email)
        print(f"password reset for {email}; their sessions were signed out")


if __name__ == "__main__":
    main()

import json
import re
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path

from sqlalchemy import create_engine, text

from .config import DATABASE_URL

engine = create_engine(DATABASE_URL, pool_pre_ping=True, pool_recycle=3600, future=True)

SCHEMA = Path(__file__).resolve().parents[1] / "sql" / "schema.sql"


def _coerce(v):
    if isinstance(v, Decimal):
        return int(v) if v == v.to_integral_value() else float(v)
    if isinstance(v, datetime):
        return v.isoformat(sep=" ", timespec="seconds")
    if isinstance(v, date):
        return v.isoformat()
    return v


def q(sql: str, **params) -> list[dict]:
    """Run a read query and return a list of plain dicts."""
    with engine.connect() as conn:
        rows = conn.execute(text(sql), params).mappings().all()
    return [{k: _coerce(v) for k, v in r.items()} for r in rows]


def as_json(value):
    """MySQL JSON columns come back as str from PyMySQL."""
    if value is None or isinstance(value, (list, dict)):
        return value
    try:
        return json.loads(value)
    except (TypeError, ValueError):
        return None


def ensure_schema():
    """CREATE TABLE IF NOT EXISTS for every table in sql/schema.sql.
    Idempotent: a no-op once the tables exist."""
    ddl = re.sub(r"--[^\n]*", "", SCHEMA.read_text())
    with engine.begin() as conn:
        for stmt in (s.strip() for s in ddl.split(";")):
            if stmt:
                conn.execute(text(stmt))

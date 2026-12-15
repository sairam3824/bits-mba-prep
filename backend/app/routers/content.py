"""Companies, questions, resources and faculty recommendations.

Reads are public (the portal is browsable without signing in, as before);
writes need the right role.
"""
import hashlib
import json

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from .. import auth
from ..db import as_json, engine, q

router = APIRouter(prefix="/api", tags=["content"])

DIFFICULTIES = ("Easy", "Medium", "Hard")

# ------------------------------------------------------------------ companies


class CompanyIn(BaseModel):
    name: str = Field(min_length=1, max_length=191)
    sector: str = "General"
    logo: str | None = None
    description: str | None = None
    roles: list[str] = []


def _company(r: dict) -> dict:
    return {"id": str(r["id"]), "name": r["name"], "sector": r["sector"], "logo": r["logo"] or "",
            "description": r["description"] or "", "roles": as_json(r["roles"]) or []}


@router.get("/companies")
def list_companies():
    return [_company(r) for r in q("SELECT * FROM company ORDER BY name")]


@router.post("/companies")
def add_company(body: CompanyIn, request: Request, user: dict = Depends(auth.require_admin)):
    try:
        with engine.begin() as conn:
            res = conn.execute(
                text("INSERT INTO company (name, sector, logo, description, roles) VALUES (:n, :s, :l, :d, :r)"),
                {"n": body.name.strip(), "s": body.sector or "General", "l": body.logo,
                 "d": body.description, "r": json.dumps(body.roles)},
            )
            new_id = res.lastrowid
            auth.audit(conn, "company_added", user=user, detail=body.name, ip=auth.client_ip(request))
    except IntegrityError:
        raise HTTPException(409, f"A company named '{body.name}' already exists.")
    return _company(q("SELECT * FROM company WHERE id = :id", id=new_id)[0])


# ------------------------------------------------------------------ questions


class QuestionIn(BaseModel):
    companyId: str
    text: str = Field(min_length=1)
    topic: str = "General"
    difficulty: str = "Medium"
    idealApproach: str | None = ""
    askedInBITS: bool = False
    role: str | None = None


_Q_SELECT = """SELECT q.*, c.name AS company_name FROM question q JOIN company c ON c.id = q.company_id"""


def _question(r: dict) -> dict:
    return {"id": str(r["id"]), "companyId": str(r["company_id"]), "companyName": r["company_name"],
            "text": r["question"], "topic": r["topic"], "difficulty": r["difficulty"],
            "idealApproach": r["ideal_approach"] or "", "frequency": 0,
            "askedInBITS": bool(r["asked_at_bits"]), "role": r["role"] or "General", "domain": "General"}


@router.get("/questions")
def list_questions():
    return [_question(r) for r in q(_Q_SELECT + " ORDER BY q.created_at DESC, q.id DESC")]


@router.post("/questions")
def upsert_question(body: QuestionIn, request: Request, user: dict = Depends(auth.require_admin)):
    """Insert, or update the existing question with the same text at the same company."""
    try:
        company_id = int(body.companyId)
    except ValueError:
        raise HTTPException(400, "Unknown company.")
    difficulty = body.difficulty if body.difficulty in DIFFICULTIES else "Medium"
    qhash = hashlib.sha256(body.text.strip().encode()).hexdigest()
    with engine.begin() as conn:
        if not conn.execute(text("SELECT 1 FROM company WHERE id = :id"), {"id": company_id}).first():
            raise HTTPException(400, "Unknown company.")
        conn.execute(
            text("""INSERT INTO question (company_id, question, question_hash, topic, difficulty, ideal_approach, asked_at_bits, role)
                    VALUES (:c, :t, :h, :topic, :d, :a, :b, :r)
                    ON DUPLICATE KEY UPDATE topic = VALUES(topic), difficulty = VALUES(difficulty),
                      ideal_approach = VALUES(ideal_approach), asked_at_bits = VALUES(asked_at_bits), role = VALUES(role)"""),
            {"c": company_id, "t": body.text.strip(), "h": qhash, "topic": body.topic or "General", "d": difficulty,
             "a": body.idealApproach, "b": int(body.askedInBITS), "r": body.role},
        )
        auth.audit(conn, "question_saved", user=user, ip=auth.client_ip(request))
    return _question(q(_Q_SELECT + " WHERE q.company_id = :c AND q.question_hash = :h", c=company_id, h=qhash)[0])


# ------------------------------------------------------------------ resources


class ResourceIn(BaseModel):
    title: str = Field(min_length=1, max_length=512)
    url: str = Field(min_length=1, max_length=2048)
    description: str | None = ""
    category: str = "General"
    source: str | None = None
    duration: str | None = None


def _resource(r: dict) -> dict:
    return {"id": str(r["id"]), "title": r["title"], "url": r["url"], "description": r["description"] or "",
            "category": r["category"], "source": r["source"] or "", "duration": r["duration"] or ""}


@router.get("/resources")
def list_resources():
    return [_resource(r) for r in q("SELECT * FROM resource ORDER BY created_at DESC, id DESC")]


@router.post("/resources")
def add_resource(body: ResourceIn, request: Request, user: dict = Depends(auth.require_admin)):
    with engine.begin() as conn:
        res = conn.execute(
            text("INSERT INTO resource (title, url, description, category, source, duration) VALUES (:t, :u, :d, :c, :s, :du)"),
            {"t": body.title, "u": body.url, "d": body.description, "c": body.category or "General",
             "s": body.source, "du": body.duration},
        )
        new_id = res.lastrowid
        auth.audit(conn, "resource_added", user=user, detail=body.title, ip=auth.client_ip(request))
    return _resource(q("SELECT * FROM resource WHERE id = :id", id=new_id)[0])


# ------------------------------------------------------------ recommendations


class RecommendationIn(BaseModel):
    facultyName: str = Field(min_length=1, max_length=191)
    title: str = Field(min_length=1, max_length=512)
    url: str | None = None
    description: str | None = ""
    subject: str | None = None
    goal: str | None = ""
    expectedLearning: str | None = ""
    remarks: str | None = None
    timeToComplete: str | None = None


def _recommendation(r: dict) -> dict:
    created = r["created_at"]
    return {"id": str(r["id"]), "facultyName": r["faculty_name"], "date": str(created)[:10], "title": r["title"],
            "url": r["url"] or None, "description": r["description"] or "", "subject": r["subject"],
            "goal": r["goal"] or "", "expectedLearning": r["expected_learning"] or "",
            "remarks": r["remarks"] or None, "timeToComplete": r["time_to_complete"] or None}


@router.get("/recommendations")
def list_recommendations():
    return [_recommendation(r) for r in q("SELECT * FROM recommendation ORDER BY created_at DESC, id DESC")]


@router.post("/recommendations")
def add_recommendation(body: RecommendationIn, request: Request,
                       user: dict = Depends(auth.require_roles("admin", "faculty"))):
    # faculty always publish under their own account; admins may name the faculty member
    faculty_name = body.facultyName if user["role"] == "admin" else (user["full_name"] or user["email"])
    with engine.begin() as conn:
        res = conn.execute(
            text("""INSERT INTO recommendation (faculty_name, title, url, description, subject, goal,
                      expected_learning, remarks, time_to_complete, created_by)
                    VALUES (:f, :t, :u, :d, :s, :g, :e, :r, :tt, :by)"""),
            {"f": faculty_name, "t": body.title, "u": body.url, "d": body.description, "s": body.subject,
             "g": body.goal, "e": body.expectedLearning, "r": body.remarks, "tt": body.timeToComplete, "by": user["id"]},
        )
        new_id = res.lastrowid
        auth.audit(conn, "recommendation_added", user=user, detail=body.title, ip=auth.client_ip(request))
    return _recommendation(q("SELECT * FROM recommendation WHERE id = :id", id=new_id)[0])

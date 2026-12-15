"""Interview experiences: contributors submit, admins approve or send back."""
import json
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy import text

from .. import auth
from ..db import as_json, engine, q

router = APIRouter(prefix="/api/experiences", tags=["experiences"])


class Round(BaseModel):
    id: str | None = None
    type: str = "Technical"
    difficulty: str = "Medium"
    duration: str | None = None
    description: str | None = None
    questions: list[dict] = []


class ExperienceIn(BaseModel):
    companyId: str | None = None
    companyName: str | None = None
    studentName: str | None = None
    role: str | None = None
    term: str | None = None
    difficulty: str | None = None
    outcome: str | None = None
    overallExperience: str | None = None
    roundsSnapshot: list[Round] | None = None
    status: Literal["pending", "approved", "rejected"] | None = None
    rejectionReason: str | None = None


def _experience(r: dict) -> dict:
    return {"id": str(r["id"]), "companyId": r["company_id"], "companyName": r["company_name"],
            "studentName": r["student_name"], "role": r["role"] or "", "date": str(r["created_at"])[:10],
            "difficulty": r["difficulty"], "outcome": r["outcome"], "overallExperience": r["overall_experience"] or "",
            "questions": [], "roundsSnapshot": as_json(r["rounds_snapshot"]) or [], "status": r["status"],
            "contributorId": str(r["contributor_id"]) if r["contributor_id"] is not None else None,
            "rejectionReason": r["rejection_reason"], "term": r["term"]}


@router.get("")
def list_experiences(status: Literal["approved", "pending", "rejected", "all"] = "approved",
                     user: dict | None = Depends(auth.optional_user)):
    """Approved ones are public; the review queue is for admins only."""
    if status != "approved" and (not user or user["role"] != "admin"):
        raise HTTPException(403, "Only administrators can see the review queue.")
    where = "" if status == "all" else "WHERE status = :s"
    return [_experience(r) for r in q(f"SELECT * FROM interview_experience {where} ORDER BY created_at DESC, id DESC", s=status)]


@router.get("/mine")
def my_experiences(user: dict = Depends(auth.current_user)):
    return [_experience(r) for r in q(
        "SELECT * FROM interview_experience WHERE contributor_id = :u ORDER BY created_at DESC, id DESC", u=user["id"])]


def _rounds_json(rounds):
    return json.dumps([r.model_dump(exclude_none=True) for r in rounds]) if rounds is not None else None


@router.post("")
def submit_experience(body: ExperienceIn, request: Request,
                      user: dict = Depends(auth.require_roles("admin", "contributor"))):
    if not (body.companyName or "").strip():
        raise HTTPException(400, "Company name is required.")
    with engine.begin() as conn:
        res = conn.execute(
            text("""INSERT INTO interview_experience (company_id, company_name, student_name, role, term, difficulty,
                      outcome, overall_experience, rounds_snapshot, status, contributor_id)
                    VALUES (:cid, :cn, :sn, :r, :t, :d, :o, :oe, :rs, 'pending', :u)"""),
            {"cid": body.companyId, "cn": body.companyName.strip(), "sn": body.studentName or "Anonymous",
             "r": body.role, "t": body.term, "d": body.difficulty, "o": body.outcome or "Unknown",
             "oe": body.overallExperience, "rs": _rounds_json(body.roundsSnapshot) or "[]", "u": user["id"]},
        )
        new_id = res.lastrowid
        auth.audit(conn, "experience_submitted", user=user, detail=body.companyName, ip=auth.client_ip(request))
    return _experience(q("SELECT * FROM interview_experience WHERE id = :id", id=new_id)[0])


@router.patch("/{exp_id}")
def update_experience(exp_id: int, body: ExperienceIn, request: Request, user: dict = Depends(auth.current_user)):
    """Admins review (approve / reject with a reason). The contributor who wrote
    it may edit and resubmit, which always puts it back to pending."""
    row = q("SELECT contributor_id, status FROM interview_experience WHERE id = :id", id=exp_id)
    if not row:
        raise HTTPException(404, "Not found.")
    is_admin = user["role"] == "admin"
    is_owner = row[0]["contributor_id"] == user["id"]
    if not is_admin and not is_owner:
        raise HTTPException(403, "You can only edit your own submissions.")

    fields = {
        "company_id": body.companyId, "company_name": body.companyName, "student_name": body.studentName,
        "role": body.role, "term": body.term, "difficulty": body.difficulty, "outcome": body.outcome,
        "overall_experience": body.overallExperience, "rounds_snapshot": _rounds_json(body.roundsSnapshot),
    }
    sets = {k: v for k, v in fields.items() if v}
    if is_admin and body.status:
        sets["status"] = body.status
        sets["rejection_reason"] = body.rejectionReason if body.status == "rejected" else None
    elif is_owner:
        sets["status"] = "pending"
        sets["rejection_reason"] = None
    if not sets:
        return {"ok": True}
    assignments = ", ".join(f"{k} = :{k}" for k in sets)
    with engine.begin() as conn:
        conn.execute(text(f"UPDATE interview_experience SET {assignments} WHERE id = :id"), {**sets, "id": exp_id})
        auth.audit(conn, f"experience_{sets.get('status', 'edited')}", user=user, detail=str(exp_id),
                   ip=auth.client_ip(request))
    return {"ok": True}

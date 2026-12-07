"""FastAPI app: intake, cases, the AI queue and saved media. Owner: Backend.

Run from the backend folder:
    uvicorn main:app --reload --port 8000
Then open http://localhost:8000/docs to try the API in the browser.
"""
from __future__ import annotations

import logging
import re
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

import config
from agent.followup import FollowupQuestion, clear_cached_followup, draft_followup, get_cached_followup
from flood.gauges import router as flood_router
from intake.web import router as intake_router
from pipeline import ai_queue
from pipeline.run import now
from pipeline.schema import AiStatus, Case, Language
from store.firestore import store

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(message)s")


@asynccontextmanager
async def lifespan(_: FastAPI):
    await ai_queue.start()
    yield
    await ai_queue.stop()


app = FastAPI(title="Sahana API", version="0.2.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(intake_router)
app.include_router(flood_router)

# Saved voice notes and photos, so the dashboard can play and show them.
config.MEDIA_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/media", StaticFiles(directory=config.MEDIA_DIR), name="media")


@app.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "model": config.GEMINI_MODEL,
        "fallback_models": config.GEMINI_FALLBACK_MODELS,
        "store": config.STORE,
        "gemini_key_set": bool(config.GEMINI_API_KEY),
        "maps_key_set": bool(config.GOOGLE_MAPS_API_KEY),
        "queue_waiting": ai_queue.size(),
    }


@app.get("/api/cases", response_model=list[Case])
def list_cases(limit: int = 500) -> list[Case]:
    return store.list(limit=limit)


@app.get("/api/cases/{case_id}", response_model=Case)
def get_case(case_id: str) -> Case:
    case = store.get(case_id)
    if case is None:
        raise HTTPException(404, "No case with that reference number.")
    return case


class AssignRequest(BaseModel):
    team: str


@app.post("/api/cases/{case_id}/assign", response_model=Case)
def assign_case(case_id: str, body: AssignRequest) -> Case:
    """A coordinator sends a team. The AI never does this."""
    case = store.get(case_id)
    if case is None:
        raise HTTPException(404, "No case with that reference number.")
    case.status = "assigned"
    case.assigned_team = body.team.strip() or None
    case.updated_at = now()
    return store.save(case)


@app.post("/api/cases/{case_id}/resolve", response_model=Case)
def resolve_case(case_id: str) -> Case:
    """The team reports back: help reached them."""
    case = store.get(case_id)
    if case is None:
        raise HTTPException(404, "No case with that reference number.")
    case.status = "resolved"
    case.updated_at = now()
    return store.save(case)


@app.post("/api/cases/{case_id}/retry", response_model=Case)
def retry_case(case_id: str) -> Case:
    """Put a case the AI couldn't read back in the queue."""
    case = store.get(case_id)
    if case is None:
        raise HTTPException(404, "No case with that reference number.")
    case.ai_status = AiStatus.waiting
    case.attempts = 0
    case.ai_error = None
    case.updated_at = now()
    store.save(case)
    ai_queue.enqueue(case.id)
    return case


@app.get("/api/cases/{case_id}/followup", response_model=FollowupQuestion)
def get_case_followup(case_id: str) -> FollowupQuestion:
    """Return the pre-computed follow-up question for a case without repeating LLM calls."""
    case = store.get(case_id)
    if case is None:
        raise HTTPException(404, "No case with that reference number.")
    cached = get_cached_followup(case_id)
    if cached is not None:
        return cached
    if case.ai_status == AiStatus.done:
        return draft_followup(case)
    return FollowupQuestion(needed=False, language=case.language or Language.en)


class FollowupReplyRequest(BaseModel):
    answer: str
    target_field: Optional[str] = None


@app.post("/api/cases/{case_id}/followup")
def submit_case_followup(case_id: str, body: FollowupReplyRequest) -> dict:
    """Append a citizen's clarifying reply to the case and re-queue it for processing."""
    cid = case_id.strip().lower()
    case = store.get(cid)
    if case is None:
        raise HTTPException(404, "No request with that reference number.")
    answer = body.answer.strip()
    if not answer:
        raise HTTPException(422, "Please enter your reply before sending.")

    cached = get_cached_followup(cid)
    field = body.target_field or (cached.target_field if cached else None)
    label = field or "clarification"
    addition = f"[Follow-up {label}]: {answer}"
    case.raw_text = f"{case.raw_text}\n{addition}".strip() if case.raw_text else addition
    case.transcript_original = (
        f"{case.transcript_original}\n{addition}".strip() if case.transcript_original else addition
    )

    if field == "location":
        case.address_text = answer[:300]
        case.location_text = answer[:300]
        case.missing_fields = [f for f in case.missing_fields if "location" not in f]
    elif field == "people_count":
        digits = re.search(r"\d+", answer)
        if digits:
            count = int(digits.group(0))
            if 0 < count <= 5000:
                case.form_people_count = count
                case.people_count = count
                case.confidence.people_count = 1.0
                case.missing_fields = [f for f in case.missing_fields if f != "people_count"]

    case.ai_status = AiStatus.waiting
    case.attempts = 0
    case.ai_error = None
    case.updated_at = now()
    store.save(case)
    clear_cached_followup(cid)
    ai_queue.enqueue(case.id)

    return {"status": "queued", "id": case.id, "ai_status": case.ai_status}


# ---------- Public: no names, phone numbers or exact locations ----------

@app.get("/api/track/{case_id}")
def track(case_id: str) -> dict:
    """What a sender sees when they check their reference number."""
    case = store.get(case_id.strip().lower())
    if case is None:
        raise HTTPException(404, "No request with that reference number. Check the number and try again.")
    return {
        "id": case.id,
        "created_at": case.created_at,
        "updated_at": case.updated_at,
        "ai_status": case.ai_status,
        "status": case.status,
        "assigned_team": case.assigned_team,
        "language": case.language,
        "summary_en": case.summary_en,
        "summary_local": case.summary_local,
        "district": case.district,
        "missing_fields": case.missing_fields,
    }


@app.get("/api/stats/public")
def public_stats() -> dict:
    """Totals anyone can see. Counts only: nothing that identifies a person."""
    cases = store.list(limit=100000)
    by_district: dict[str, int] = {}
    by_need: dict[str, int] = {}
    for c in cases:
        if c.district:
            by_district[c.district] = by_district.get(c.district, 0) + 1
        for n in c.needs:
            by_need[n.value] = by_need.get(n.value, 0) + 1
    today = now()[:10]
    return {
        "total": len(cases),
        "today": sum(1 for c in cases if c.created_at[:10] == today),
        "open": sum(1 for c in cases if c.status == "open"),
        "assigned": sum(1 for c in cases if c.status == "assigned"),
        "resolved": sum(1 for c in cases if c.status == "resolved"),
        "people_reported": sum(c.people_count or 0 for c in cases),
        "by_district": dict(sorted(by_district.items(), key=lambda kv: -kv[1])),
        "by_need": dict(sorted(by_need.items(), key=lambda kv: -kv[1])),
    }

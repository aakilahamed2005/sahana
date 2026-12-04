"""FastAPI app: intake, cases, the AI queue and saved media. Owner: Backend.

Run from the backend folder:
    uvicorn main:app --reload --port 8000
Then open http://localhost:8000/docs to try the API in the browser.
"""
from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

import config
from intake.web import router as intake_router
from pipeline import ai_queue
from pipeline.run import now
from pipeline.schema import AiStatus, Case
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

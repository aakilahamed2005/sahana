"""FastAPI app: routes for intake, cases and health check. Owner: Backend.

Run from the backend folder:
    uvicorn main:app --reload --port 8000
Then open http://localhost:8000/docs to try the API in the browser.
"""
from __future__ import annotations

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

import config
from intake.web import router as intake_router
from pipeline.schema import Case
from store.firestore import store

app = FastAPI(title="Sahana API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(intake_router)


@app.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "model": config.GEMINI_MODEL,
        "store": config.STORE,
        "gemini_key_set": bool(config.GEMINI_API_KEY),
    }


@app.get("/api/cases", response_model=list[Case])
def list_cases(limit: int = 200) -> list[Case]:
    return store.list(limit=limit)


@app.get("/api/cases/{case_id}", response_model=Case)
def get_case(case_id: str) -> Case:
    case = store.get(case_id)
    if case is None:
        raise HTTPException(404, "Case not found")
    return case

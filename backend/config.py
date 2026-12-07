"""Loads settings from the project's .env file. Owner: Backend."""
from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
# Use the exact model name AI Studio shows; override in .env if it changes.
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")
# How much the model "thinks" before answering: low is fastest for gemini-3.8-flash.
# Some models also accept "minimal". Leave empty to use the model's default.
GEMINI_THINKING_LEVEL = os.getenv("GEMINI_THINKING_LEVEL", "low").strip().lower()
# Longest wait for one Gemini call before it counts as busy and is retried.
GEMINI_TIMEOUT_SECONDS = int(os.getenv("GEMINI_TIMEOUT_SECONDS", "25"))
# Tried in order when the main model is busy (503 / 429). Comma-separated.
GEMINI_FALLBACK_MODELS = [
    m.strip()
    for m in os.getenv("GEMINI_FALLBACK_MODELS", "gemini-3.5-flash").split(",")
    if m.strip()
]
GEMINI_EMBEDDING_MODEL = os.getenv("GEMINI_EMBEDDING_MODEL", "gemini-embedding-001")

# Merge: spatial pre-filter + semantic similarity across languages
MERGE_RADIUS_KM = float(os.getenv("MERGE_RADIUS_KM", "0.5"))
MERGE_WINDOW_HOURS = float(os.getenv("MERGE_WINDOW_HOURS", "24"))
MERGE_SIMILARITY_THRESHOLD = float(os.getenv("MERGE_SIMILARITY_THRESHOLD", "0.82"))

# Follow-up: ask when location or people_count confidence is below this threshold
FOLLOWUP_CONFIDENCE_THRESHOLD = float(os.getenv("FOLLOWUP_CONFIDENCE_THRESHOLD", "0.5"))

GOOGLE_CLOUD_PROJECT = os.getenv("GOOGLE_CLOUD_PROJECT", "")

# Locate: turns the place in a message into map coordinates (Places API (New), then Geocoding API).
# Use a server key restricted to those two APIs. Leave empty to skip locating.
GOOGLE_MAPS_API_KEY = os.getenv("GOOGLE_MAPS_API_KEY", "")
# Location check thresholds (km between the sender's GPS and the place in the message)
LOCATION_MATCH_KM = float(os.getenv("LOCATION_MATCH_KM", "3"))
LOCATION_NEARBY_KM = float(os.getenv("LOCATION_NEARBY_KM", "15"))
# Where cases are kept:
#   "file"      a JSON file in backend/data/ (default; survives restarts, no cloud setup)
#   "firestore" Google Firestore (needs `gcloud auth application-default login`)
#   "memory"    RAM only (lost on restart)
STORE = os.getenv("STORE", "file").lower()

# Saved voice notes and photos, and the file store, live here.
DATA_DIR = Path(os.getenv("DATA_DIR", str(Path(__file__).resolve().parent / "data")))
MEDIA_DIR = DATA_DIR / "media"

# The AI queue
QUEUE_WORKERS = int(os.getenv("QUEUE_WORKERS", "2"))           # messages read at the same time
QUEUE_MAX_ATTEMPTS = int(os.getenv("QUEUE_MAX_ATTEMPTS", "5"))  # then a person reads it
QUEUE_RETRY_SECONDS = int(os.getenv("QUEUE_RETRY_SECONDS", "20"))  # first wait; doubles each time

# Frontend addresses allowed to call the API.
CORS_ORIGINS = [
    o.strip()
    for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
    if o.strip()
]

PROMPTS_DIR = Path(__file__).resolve().parent / "prompts"

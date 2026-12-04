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

GOOGLE_CLOUD_PROJECT = os.getenv("GOOGLE_CLOUD_PROJECT", "")
# "firestore" saves cases in Firestore; "memory" keeps them in RAM (no cloud setup needed).
STORE = os.getenv("STORE", "memory").lower()

# Frontend addresses allowed to call the API.
CORS_ORIGINS = [
    o.strip()
    for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
    if o.strip()
]

PROMPTS_DIR = Path(__file__).resolve().parent / "prompts"

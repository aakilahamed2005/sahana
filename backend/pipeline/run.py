"""Two steps for every message. Owner: Backend.

1. create_case: save the message and any voice note or photo straight away (no AI), so nothing
   is lost and the sender gets a reference number at once.
2. process_case: run the AI steps on a saved case. Called by the queue in pipeline/ai_queue.py.

Locate, See, Merge and Rank plug into process_case in later parts.
"""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

import config
from pipeline.audio import to_supported_audio
from pipeline.locate import locate
from pipeline.schema import AiStatus, Case
from pipeline.understand import EXTENSION_MIME, _is_retryable, understand
from store.firestore import store


class RetryLater(Exception):
    """The AI was busy or unreachable: put the case back in the queue."""


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


def valid_gps(lat: Optional[float], lng: Optional[float]) -> bool:
    if lat is None or lng is None:
        return False
    if lat == 0 and lng == 0:  # what empty form fields often send
        return False
    return -90 <= lat <= 90 and -180 <= lng <= 180


def _extension(filename: Optional[str], mime: str) -> str:
    suffix = Path(filename or "").suffix.lower()
    if suffix in EXTENSION_MIME:
        return suffix
    for ext, m in EXTENSION_MIME.items():
        if m == mime:
            return ext
    return ".bin"


# ---------- Step 1: save ----------

def create_case(
    *,
    source: str,
    text: Optional[str] = None,
    media: Optional[bytes] = None,
    mime_type: Optional[str] = None,
    filename: Optional[str] = None,
    lat: Optional[float] = None,
    lng: Optional[float] = None,
) -> Case:
    """Save the raw message as a case waiting for the AI. Fast: no network calls."""
    case_id = uuid.uuid4().hex[:12]
    created = now()
    case = Case(id=case_id, source=source, created_at=created, updated_at=created)

    if text and text.strip():
        case.raw_text = text.strip()
        case.transcript_original = case.raw_text  # shown until the AI fills in the real one

    if media and mime_type:
        config.MEDIA_DIR.mkdir(parents=True, exist_ok=True)
        name = f"{case_id}{_extension(filename, mime_type)}"
        (config.MEDIA_DIR / name).write_bytes(media)
        case.media_urls = [f"/media/{name}"]
        case.media_mime = mime_type

    if valid_gps(lat, lng):
        case.sender_lat, case.sender_lng = lat, lng
        # Shown on the map until the AI has read the message and the location check has run.
        case.lat, case.lng, case.location_confidence, case.location_source = lat, lng, 0.8, "gps"

    return store.save(case)


# ---------- Step 2: AI ----------

def _load_media(case: Case) -> tuple[Optional[bytes], Optional[str]]:
    if not case.media_urls or not case.media_mime:
        return None, None
    path = config.MEDIA_DIR / Path(case.media_urls[0]).name
    if not path.exists():
        return None, None
    return to_supported_audio(path.read_bytes(), case.media_mime)


def process_case(case_id: str) -> Case:
    """Run the AI on one saved case. Raises RetryLater if Gemini is busy; any other error is final."""
    case = store.get(case_id)
    if case is None:
        raise ValueError(f"No case {case_id}")

    case.ai_status = AiStatus.processing
    case.attempts += 1
    case.updated_at = now()
    store.save(case)

    media, mime = _load_media(case)
    try:
        extraction = understand(text=case.raw_text, media=media, mime_type=mime)
    except Exception as e:  # noqa: BLE001
        busy = (isinstance(e, RuntimeError) and "busy" in str(e)) or _is_retryable(e) or isinstance(e, OSError)
        if busy:
            raise RetryLater(str(e)) from e
        raise

    # Fill in what the AI understood, keeping what the sender sent.
    for field in type(extraction).model_fields:
        setattr(case, field, getattr(extraction, field))

    # Step 2: find the place in the message and check it against the sender's GPS.
    locate(case)

    # Clear anything left from an earlier failed attempt; Rank (part 6) sets these properly.
    case.reasons = []
    case.priority = 3

    # TODO: see (photo analysis), merge (duplicates), rank (priority + reasons)

    # A person looks at it if the location is missing, unclear, or doesn't add up.
    # (A missing people count is asked for in the case details, not a reason for review.)
    case.needs_review = (
        case.lat is None
        or case.location_confidence < 0.5
        or case.location_check in ("differs", "abroad")
    )

    case.ai_status = AiStatus.done
    case.ai_error = None
    case.updated_at = now()
    return store.save(case)


def mark_failed(case_id: str, error: str) -> None:
    """The AI gave up: keep the case, flag it for a person, and put it near the top."""
    case = store.get(case_id)
    if case is None:
        return
    case.ai_status = AiStatus.failed
    case.ai_error = error[:500]
    case.needs_review = True
    case.priority = min(case.priority, 2)
    case.reasons = ["AI could not read it: needs a person"]
    case.updated_at = now()
    store.save(case)


def mark_waiting(case_id: str, error: str) -> None:
    case = store.get(case_id)
    if case is None:
        return
    case.ai_status = AiStatus.waiting
    case.ai_error = error[:500]
    case.updated_at = now()
    store.save(case)

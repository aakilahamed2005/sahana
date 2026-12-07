"""Two steps for every message. Owner: Backend.

1. create_case: save the message and any voice note or photo straight away (no AI), so nothing
   is lost and the sender gets a reference number at once.
2. process_case: run the AI steps on a saved case. Called by the queue in pipeline/ai_queue.py.

Locate, See, Merge and Rank plug into process_case in later parts.
"""
from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

import config
from agent.followup import draft_followup
from pipeline.audio import to_supported_audio
from pipeline.locate import locate
from pipeline.merge import merge
from pipeline.rank import rank
from pipeline.schema import AiStatus, Case
from pipeline.see import see
from pipeline.understand import EXTENSION_MIME, _is_retryable, understand
from store.firestore import store

log = logging.getLogger("sahana.run")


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
    attachments: Optional[list[tuple[bytes, str, Optional[str]]]] = None,
    lat: Optional[float] = None,
    lng: Optional[float] = None,
    form: Optional[dict] = None,
) -> Case:
    """Save the request as a case waiting for the AI. Fast: no network calls.

    attachments: (bytes, mime, filename) for each voice note or photo. media/mime_type/filename
    is the single-file form used by older callers. form: answers from the help form (Case field names).
    """
    case_id = uuid.uuid4().hex[:12]
    created = now()
    # Built through the model so form answers are checked and converted (e.g. "elderly" -> Vulnerable).
    case = Case(id=case_id, source=source, created_at=created, updated_at=created, **(form or {}))

    if text and text.strip():
        case.raw_text = text.strip()
        case.transcript_original = case.raw_text  # shown until the AI fills in the real one

    files = list(attachments or [])
    if media and mime_type:
        files.append((media, mime_type, filename))
    if files:
        config.MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    for i, (data, mime, fname) in enumerate(files, start=1):
        name = f"{case_id}-{i}{_extension(fname, mime)}"
        (config.MEDIA_DIR / name).write_bytes(data)
        case.media_urls.append(f"/media/{name}")
        case.media_mimes.append(mime)

    if case.form_water_level:
        case.water_depth = case.form_water_level

    if valid_gps(lat, lng):
        case.sender_lat, case.sender_lng = lat, lng
        # Shown on the map until the AI has read the message and the location check has run.
        case.lat, case.lng, case.location_confidence, case.location_source = lat, lng, 0.8, "gps"

    return store.save(case)


# ---------- Step 2: AI ----------

def _load_media(case: Case) -> list[tuple[bytes, str]]:
    files: list[tuple[bytes, str]] = []
    for url, mime in zip(case.media_urls, case.media_mimes):
        path = config.MEDIA_DIR / Path(url).name
        if path.exists():
            files.append(to_supported_audio(path.read_bytes(), mime))
    return files


def _form_details(case: Case) -> Optional[str]:
    """The form answers as plain lines for Gemini, so its summary and map search use them."""
    lines = []
    if case.address_text:
        lines.append(f"Address or nearest landmark: {case.address_text}")
    if case.district:
        lines.append(f"District: {case.district}")
    if case.form_people_count is not None:
        lines.append(f"Number of people: {case.form_people_count}")
    if case.form_vulnerable:
        lines.append(f"Vulnerable people: {', '.join(v.value for v in case.form_vulnerable)}")
    if case.form_needs:
        lines.append(f"Needs: {', '.join(n.value for n in case.form_needs)}")
    if case.form_water_level:
        lines.append(f"Water level: {case.form_water_level} deep")
    if case.for_someone_else:
        lines.append("The sender is asking for help for someone else (not themselves).")
    return "\n".join(lines) or None


def _apply_form(case: Case) -> None:
    """What the sender ticked or typed on the form beats what the AI read from free text."""
    if case.form_people_count is not None:
        case.people_count = case.form_people_count
        case.confidence.people_count = 1.0
    for v in case.form_vulnerable:
        if v not in case.vulnerable:
            case.vulnerable.append(v)
    for n in case.form_needs:
        if n not in case.needs:
            case.needs.append(n)
    if case.form_water_level:
        case.water_depth = case.form_water_level
    phone = case.contact_phone or case.reporter_phone
    if phone:
        case.callback_number = phone
    if not case.location_text and case.address_text:
        case.location_text = case.address_text
    provided = {
        "people_count": case.people_count is not None,
        "callback_number": bool(case.callback_number),
        "location_text": bool(case.location_text),
    }
    case.missing_fields = [f for f in case.missing_fields if not provided.get(f, False)]


def process_case(case_id: str) -> Case:
    """Run the AI on one saved case. Raises RetryLater if Gemini is busy; any other error is final."""
    case = store.get(case_id)
    if case is None:
        raise ValueError(f"No case {case_id}")

    case.ai_status = AiStatus.processing
    case.attempts += 1
    case.updated_at = now()
    store.save(case)

    try:
        extraction = understand(
            text=case.raw_text, attachments=_load_media(case), form_details=_form_details(case)
        )
    except Exception as e:  # noqa: BLE001
        busy = (isinstance(e, RuntimeError) and "busy" in str(e)) or _is_retryable(e) or isinstance(e, OSError)
        if busy:
            raise RetryLater(str(e)) from e
        raise

    # Fill in what the AI understood, keeping what the sender sent.
    for field in type(extraction).model_fields:
        setattr(case, field, getattr(extraction, field))
    _apply_form(case)

    # Step 2: find the place in the message and check it against the sender's GPS.
    locate(case)

    # Clear anything left from an earlier failed attempt before Steps 3-5 populate them.
    case.reasons = []
    case.priority = 3
    case.priority_score = 0.0

    # Step 3: inspect attached photos for water depth, hazards, and reused-image suspicion.
    try:
        see(case)
    except Exception as e:  # noqa: BLE001 - transient/vision failures must not discard extraction
        log.warning("see failed for %s: %s", case.id, e)

    # Step 4: group cross-lingual duplicate reports within 500m using Gemini Embeddings.
    try:
        merge(case)
    except Exception as e:  # noqa: BLE001 - merge failures must not block triage
        log.warning("merge failed for %s: %s", case.id, e)
        case.cluster_id = case.cluster_id or case.id
        case.merged_count = max(1, case.merged_count)

    # Step 5: deterministic urgency score, priority tier, and reason chips in Python code.
    rank(case)

    # A person looks at it if the location is missing, unclear, or doesn't add up.
    # (A missing people count is asked for in the case details, not a reason for review.)
    location_gap = (
        case.lat is None
        or case.location_confidence < 0.5
        or case.location_check in ("none", "differs", "abroad")
    )
    case.needs_review = (
        case.lat is None
        or case.location_confidence < 0.5
        or case.location_check in ("differs", "abroad")
    )
    if location_gap and not any("location" in f for f in case.missing_fields):
        case.missing_fields.append("location_text")
    if case.people_count is None and "people_count" not in case.missing_fields:
        case.missing_fields.append("people_count")

    # Step 6: draft & cache one clarifying question in the sender's language if needed.
    try:
        draft_followup(case)
    except Exception as e:  # noqa: BLE001 - follow-up failures must not prevent saving the case
        log.warning("followup failed for %s: %s", case.id, e)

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

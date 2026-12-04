"""Runs the pipeline steps in order for one message and saves the Case. Owner: Backend.

Part 1 runs step 1 (Understand) only. Locate, See, Merge and Rank plug in here later.
"""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Optional

from pipeline.audio import to_supported_audio
from pipeline.schema import Case
from pipeline.understand import understand
from store.firestore import store


def valid_gps(lat: Optional[float], lng: Optional[float]) -> bool:
    if lat is None or lng is None:
        return False
    if lat == 0 and lng == 0:
        return False
    return -90 <= lat <= 90 and -180 <= lng <= 180


def process_message(
    *,
    source: str,
    text: Optional[str] = None,
    media: Optional[bytes] = None,
    mime_type: Optional[str] = None,
    lat: Optional[float] = None,
    lng: Optional[float] = None,
) -> Case:
    if media and mime_type:
        media, mime_type = to_supported_audio(media, mime_type)

    extraction = understand(text=text, media=media, mime_type=mime_type)

    case = Case(
        **extraction.model_dump(),
        id=uuid.uuid4().hex[:12],
        source=source,
        created_at=datetime.now(timezone.utc).isoformat(),
    )

    # A GPS pin from the sender's phone beats any landmark guess.
    # (0, 0) is what empty form fields often send, so it doesn't count as a location.
    if valid_gps(lat, lng):
        case.lat, case.lng, case.location_confidence = lat, lng, 1.0

    # TODO part 5: locate (landmark -> lat/lng) and see (photo analysis)
    # TODO part 6: merge (duplicates) and rank (priority + reasons)
    location_conf = 1.0 if case.lat is not None else case.confidence.location
    case.needs_review = min(location_conf, case.confidence.people_count) < 0.5

    return store.save(case)

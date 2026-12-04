"""Upload endpoint used by the citizen web app (voice, photo, text, GPS). Owner: Backend.

The message is saved and queued straight away; the AI reads it in the background.
The reply comes back in well under a second, whatever state Gemini is in.
"""
from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from pipeline import ai_queue
from pipeline.run import create_case
from pipeline.schema import Case
from pipeline.understand import guess_mime

router = APIRouter(prefix="/api", tags=["intake"])

MAX_FILE_BYTES = 20 * 1024 * 1024  # 20 MB: inline request limit for Gemini


@router.post("/messages", response_model=Case, status_code=202)
async def submit_message(
    text: Optional[str] = Form(None),
    file: Optional[UploadFile] = File(None),
    lat: Optional[float] = Form(None),
    lng: Optional[float] = Form(None),
    source: str = Form("web"),
) -> Case:
    """Accepts text, a voice note or photo, or both. Returns the saved case (ai_status: waiting)."""
    media, mime, filename = None, None, None
    if file is not None and file.filename:
        media = await file.read()
        filename = file.filename
        if len(media) > MAX_FILE_BYTES:
            raise HTTPException(413, "The file is larger than 20 MB. Send a shorter voice note or a smaller photo.")
        try:
            mime = guess_mime(file.filename, file.content_type)
        except ValueError as e:
            raise HTTPException(415, str(e))

    if not (text and text.strip()) and not media:
        raise HTTPException(400, "Send text, a file, or both.")

    case = create_case(source=source, text=text, media=media, mime_type=mime, filename=filename, lat=lat, lng=lng)
    ai_queue.enqueue(case.id)
    return case

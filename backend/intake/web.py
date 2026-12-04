"""Upload endpoint used by the citizen web app (voice, photo, text, GPS). Owner: Backend."""
from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from pipeline.run import process_message
from pipeline.schema import Case
from pipeline.understand import guess_mime

router = APIRouter(prefix="/api", tags=["intake"])

MAX_FILE_BYTES = 20 * 1024 * 1024  # 20 MB: inline request limit for Gemini


@router.post("/messages", response_model=Case)
async def submit_message(
    text: Optional[str] = Form(None),
    file: Optional[UploadFile] = File(None),
    lat: Optional[float] = Form(None),
    lng: Optional[float] = Form(None),
    source: str = Form("web"),
) -> Case:
    """Accepts text, a voice note or photo, or both. Returns the saved case."""
    media, mime = None, None
    if file is not None and file.filename:
        media = await file.read()
        if len(media) > MAX_FILE_BYTES:
            raise HTTPException(413, "File is larger than 20 MB")
        try:
            mime = guess_mime(file.filename, file.content_type)
        except ValueError as e:
            raise HTTPException(415, str(e))

    if not (text and text.strip()) and not media:
        raise HTTPException(400, "Send text, a file, or both")

    try:
        return process_message(source=source, text=text, media=media, mime_type=mime, lat=lat, lng=lng)
    except RuntimeError as e:          # missing API key, or Gemini busy on every model
        status = 503 if "busy" in str(e) else 500
        raise HTTPException(status, str(e))
    except Exception as e:             # Gemini or parsing failure: report it, don't crash
        raise HTTPException(502, f"Could not process the message: {e}")

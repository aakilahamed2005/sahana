"""The public help form and the simple message endpoint. Owner: Backend.

Requests are saved and queued straight away; the AI reads them in the background.
The reply comes back in well under a second, whatever state Gemini is in.
"""
from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from pipeline import ai_queue
from pipeline.forms import WATER_LEVELS, clean_district, clean_text, normalise_phone, split_list
from pipeline.run import create_case
from pipeline.schema import Case, Need, Vulnerable
from pipeline.understand import guess_mime

router = APIRouter(prefix="/api", tags=["intake"])

MAX_FILE_BYTES = 10 * 1024 * 1024   # per file
MAX_FILES = 5                        # e.g. 1 voice note + 4 photos
MAX_TOTAL_BYTES = 19 * 1024 * 1024   # Gemini's inline limit for one request is 20 MB


async def _read_files(uploads: list[UploadFile]) -> list[tuple[bytes, str, Optional[str]]]:
    files: list[tuple[bytes, str, Optional[str]]] = []
    total = 0
    for up in uploads:
        if up is None or not up.filename:
            continue
        data = await up.read()
        if not data:
            continue
        if len(data) > MAX_FILE_BYTES:
            raise HTTPException(413, f"{up.filename} is larger than 10 MB. Send a smaller photo or a shorter voice note.")
        total += len(data)
        try:
            mime = guess_mime(up.filename, up.content_type)
        except ValueError as e:
            raise HTTPException(415, f"{e}. Send photos (JPG, PNG, WEBP) or voice notes.")
        files.append((data, mime, up.filename))
    if len(files) > MAX_FILES:
        raise HTTPException(413, f"Send at most {MAX_FILES} files.")
    if total > MAX_TOTAL_BYTES:
        raise HTTPException(413, "The files together are larger than 19 MB. Send fewer or smaller files.")
    return files


@router.post("/requests", response_model=Case, status_code=202)
async def submit_help_request(
    # Contact: required, so a coordinator can call back
    reporter_name: str = Form(...),
    reporter_phone: str = Form(...),
    for_someone_else: bool = Form(False),
    contact_name: Optional[str] = Form(None),
    contact_phone: Optional[str] = Form(None),
    # Where
    address_text: Optional[str] = Form(None),
    district: Optional[str] = Form(None),
    lat: Optional[float] = Form(None),
    lng: Optional[float] = Form(None),
    # What's happening
    water_level: Optional[str] = Form(None),
    people_count: Optional[int] = Form(None),
    vulnerable: Optional[str] = Form(None),   # comma-separated, e.g. "elderly,child"
    needs: Optional[str] = Form(None),        # comma-separated, e.g. "rescue,medicine"
    description: Optional[str] = Form(None),
    consent_to_share: bool = Form(False),
    files: list[UploadFile] = File(default=[]),
) -> Case:
    """The full help form. Returns the saved case (ai_status: waiting) with its reference number (id)."""
    name = clean_text(reporter_name, 120)
    phone = normalise_phone(reporter_phone)
    if not name:
        raise HTTPException(422, "Enter your name.")
    if not phone:
        raise HTTPException(422, "Enter a phone number we can call, for example 077 123 4567.")
    if not consent_to_share:
        raise HTTPException(422, "Tick the box to let rescue teams see your details, so they can contact you.")

    other_phone = normalise_phone(contact_phone) if for_someone_else else None
    if for_someone_else and contact_phone and not other_phone:
        raise HTTPException(422, "The other person's phone number doesn't look right. Check it or leave it empty.")

    dist = clean_district(district)
    address = clean_text(address_text, 300)
    has_gps = lat is not None and lng is not None and not (lat == 0 and lng == 0)
    if not (address or dist or has_gps):
        raise HTTPException(422, "Tell us where help is needed: share your location, choose a district, or type an address.")

    level = (water_level or "").strip().lower() or None
    if level and level not in WATER_LEVELS:
        level = None
    count = people_count if people_count is not None and 0 < people_count <= 5000 else None
    form_vulnerable = split_list(vulnerable, {v.value for v in Vulnerable})
    form_needs = split_list(needs, {n.value for n in Need})
    text = clean_text(description, 1000)

    uploads = await _read_files(files)
    if not (text or uploads or level or form_needs or form_vulnerable or count):
        raise HTTPException(422, "Tell us what's happening: describe it, record a voice note, or choose what you need.")

    case = create_case(
        source="web",
        text=text,
        attachments=uploads,
        lat=lat,
        lng=lng,
        form={
            "reporter_name": name,
            "reporter_phone": phone,
            "for_someone_else": for_someone_else,
            "contact_name": clean_text(contact_name, 120) if for_someone_else else None,
            "contact_phone": other_phone,
            "address_text": address,
            "district": dist,
            "form_people_count": count,
            "form_vulnerable": form_vulnerable,
            "form_needs": form_needs,
            "form_water_level": level,
            "consent_to_share": True,
        },
    )
    ai_queue.enqueue(case.id)
    return case


@router.post("/messages", response_model=Case, status_code=202)
async def submit_message(
    text: Optional[str] = Form(None),
    file: Optional[UploadFile] = File(None),
    lat: Optional[float] = Form(None),
    lng: Optional[float] = Form(None),
    source: str = Form("web"),
) -> Case:
    """A bare message with no form (used by tests, Telegram and the WhatsApp import)."""
    uploads = await _read_files([file] if file is not None else [])
    if not (text and text.strip()) and not uploads:
        raise HTTPException(400, "Send text, a file, or both.")
    case = create_case(source=source, text=text, attachments=uploads, lat=lat, lng=lng)
    ai_queue.enqueue(case.id)
    return case

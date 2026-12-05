"""The Case schema: the shared contract between AI, backend and frontend.

Agree on this file first. The frontend type in frontend/src/lib/types.ts must match it.
Pass Case.model_json_schema() to Gemini as the response schema for structured output.
"""
from __future__ import annotations

from enum import Enum
from typing import Optional

from pydantic import BaseModel, Field


class Language(str, Enum):
    si = "si"          # Sinhala
    ta = "ta"          # Tamil
    en = "en"          # English
    mixed = "mixed"    # Singlish / Tanglish / code-mixed


class Vulnerable(str, Enum):
    elderly = "elderly"
    child = "child"
    infant = "infant"
    pregnant = "pregnant"
    disabled = "disabled"


class Hazard(str, Enum):
    water_rising = "water_rising"
    trapped = "trapped"
    on_roof = "on_roof"
    landslide_risk = "landslide_risk"
    no_power = "no_power"


class Need(str, Enum):
    rescue = "rescue"
    food = "food"
    water = "water"
    medicine = "medicine"
    shelter = "shelter"


class Confidence(BaseModel):
    location: float = Field(0.0, ge=0, le=1)
    people_count: float = Field(0.0, ge=0, le=1)
    medical_needs: float = Field(0.0, ge=0, le=1)


class CaseExtraction(BaseModel):
    """What Gemini returns for ONE message (step 1: Understand)."""

    language: Language
    transcript_original: str = Field(description="Exact words in the original script")
    summary_en: str = Field(description="One-sentence English summary")
    summary_local: str = Field(description="One-sentence summary in the sender's language")
    location_text: str = Field("", description="Location as the sender described it")
    location_query: str = Field(
        "", description="English Google Maps search for that place, ending in 'Sri Lanka'; empty if no place is named"
    )
    landmarks: list[str] = []
    people_count: Optional[int] = None
    vulnerable: list[Vulnerable] = []
    medical_needs: list[str] = []
    hazards: list[Hazard] = []
    needs: list[Need] = []
    callback_number: Optional[str] = None
    missing_fields: list[str] = Field([], description="Important fields the message did not give")
    confidence: Confidence = Confidence()


class AiStatus(str, Enum):
    waiting = "waiting"        # saved, in the queue for Gemini
    processing = "processing"  # Gemini is reading it now
    done = "done"              # AI fields are filled in
    failed = "failed"          # AI couldn't read it: a person must (nothing is lost)


class Case(CaseExtraction):
    """A stored case: the sender's message, what the AI understood, and what later steps add.

    A case is saved the moment a message arrives, before the AI has read it, so every
    AI field has an empty default until processing fills it in.
    """

    id: str
    source: str = Field(description="web | telegram | whatsapp_import")
    created_at: str
    updated_at: str = ""

    # What the sender sent (kept as-is so a person can always read the original)
    raw_text: Optional[str] = None
    media_urls: list[str] = []          # served by the backend, e.g. /media/<id>-1.ogg
    media_mimes: list[str] = []         # one per media_urls entry
    sender_lat: Optional[float] = None  # GPS from the sender's phone, if shared
    sender_lng: Optional[float] = None

    # What the sender filled in on the form. People's own answers beat the AI's reading.
    reporter_name: Optional[str] = None
    reporter_phone: Optional[str] = None       # normalised, e.g. +94771234567
    for_someone_else: bool = False
    contact_name: Optional[str] = None         # the person who needs help, if not the reporter
    contact_phone: Optional[str] = None
    address_text: Optional[str] = None         # "Address or nearest landmark"
    district: Optional[str] = None
    form_people_count: Optional[int] = None
    form_vulnerable: list[Vulnerable] = []
    form_needs: list[Need] = []
    form_water_level: Optional[str] = None     # ankle | knee | waist | chest | roof
    consent_to_share: bool = False

    # Queue state
    ai_status: AiStatus = AiStatus.waiting
    attempts: int = 0
    ai_error: Optional[str] = None

    # Step 1 fields, empty until the AI has read the message
    language: Optional[Language] = None  # type: ignore[assignment]
    transcript_original: str = ""
    summary_en: str = ""
    summary_local: str = ""

    # Step 2: Locate. lat/lng is where help is needed (the pin on the map).
    lat: Optional[float] = None
    lng: Optional[float] = None
    location_confidence: float = 0.0
    location_source: Optional[str] = None      # "message" | "gps"
    located_name: Optional[str] = None         # what Google Maps matched, e.g. "Kelaniya Raja Maha Vihara"
    message_lat: Optional[float] = None        # where the message text points
    message_lng: Optional[float] = None
    # Location check: does the sender's GPS agree with the place in the message? A flag, never a rejection.
    location_check: Optional[str] = None       # match | nearby | differs | abroad | gps_only | message_only | none
    location_distance_km: Optional[float] = None
    # Step 3: See
    water_depth: Optional[str] = None          # ankle | knee | waist | roof
    image_flag: Optional[str] = None           # e.g. "possibly reused" (advice only)
    # Step 4: Merge
    cluster_id: Optional[str] = None
    merged_count: int = 1
    # Step 5: Rank
    priority: int = 3                          # 1 = most urgent ... 5 = least
    priority_score: float = 0.0
    reasons: list[str] = []
    needs_review: bool = False
    # Dispatch (a human decides)
    status: str = "open"                       # open | assigned | resolved
    assigned_team: Optional[str] = None

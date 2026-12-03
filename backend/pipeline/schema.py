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
    landmarks: list[str] = []
    people_count: Optional[int] = None
    vulnerable: list[Vulnerable] = []
    medical_needs: list[str] = []
    hazards: list[Hazard] = []
    needs: list[Need] = []
    callback_number: Optional[str] = None
    missing_fields: list[str] = Field([], description="Important fields the message did not give")
    confidence: Confidence = Confidence()


class Case(CaseExtraction):
    """A stored case in Firestore: the extraction plus what later steps add."""

    id: str
    source: str = Field(description="web | telegram | whatsapp_import")
    media_urls: list[str] = []
    created_at: str
    # Step 2: Locate
    lat: Optional[float] = None
    lng: Optional[float] = None
    location_confidence: float = 0.0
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

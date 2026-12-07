"""Step 3: photo -> water depth, hazards, reused-image flag. Owner: AI."""
from __future__ import annotations

from enum import Enum
from functools import lru_cache
from pathlib import Path
from typing import Optional

from google.genai import types
from pydantic import BaseModel, Field

import config
from pipeline.schema import Case, Hazard
from pipeline.understand import generate_with_retry

_WATER_DEPTH_MAP: dict[str, str] = {
    "ANKLE": "ankle",
    "WAIST": "waist",
    "CHEST": "chest",
    "ROOFLINE": "roof",
}


class VisionWaterDepth(str, Enum):
    ANKLE = "ANKLE"
    WAIST = "WAIST"
    CHEST = "CHEST"
    ROOFLINE = "ROOFLINE"
    NONE = "NONE"


class SeeExtraction(BaseModel):
    """Structured Gemini Vision output for attached flood/landslide photos."""

    water_depth: VisionWaterDepth = VisionWaterDepth.NONE
    visible_hazards: list[Hazard] = Field(default_factory=list)
    reused_image_suspicion: bool = False
    reused_image_reason: Optional[str] = None
    confidence: float = Field(0.0, ge=0.0, le=1.0)


@lru_cache
def _prompt() -> str:
    return (config.PROMPTS_DIR / "see.md").read_text(encoding="utf-8")


def _image_attachments(case: Case) -> list[tuple[bytes, str]]:
    """Load only image attachments from MEDIA_DIR for the given case."""
    images: list[tuple[bytes, str]] = []
    for url, mime in zip(case.media_urls, case.media_mimes):
        if not mime.startswith("image/"):
            continue
        path = config.MEDIA_DIR / Path(url).name
        if path.exists():
            images.append((path.read_bytes(), mime))
    return images


def analyze_images(images: list[tuple[bytes, str]]) -> SeeExtraction:
    """Call Gemini Vision on one or more images and return structured SeeExtraction."""
    if not images:
        raise ValueError("analyze_images requires at least one image")

    parts: list = [types.Part.from_bytes(data=data, mime_type=mime) for data, mime in images]
    parts.append(_prompt())

    response = generate_with_retry(
        contents=parts,
        gen_config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=SeeExtraction,
            temperature=0,
            thinking_config=(
                types.ThinkingConfig(thinking_level=config.GEMINI_THINKING_LEVEL)
                if config.GEMINI_THINKING_LEVEL
                else None
            ),
        ),
    )
    return SeeExtraction.model_validate_json(response.text)


def _apply_see(case: Case, extraction: SeeExtraction) -> Case:
    """Apply Vision findings onto a Case in place without overriding sender form answers."""
    mapped_depth = _WATER_DEPTH_MAP.get(extraction.water_depth.value)
    if mapped_depth and not case.form_water_level:
        case.water_depth = mapped_depth

    for hazard in extraction.visible_hazards:
        if hazard not in case.hazards:
            case.hazards.append(hazard)

    if extraction.reused_image_suspicion:
        reason = (extraction.reused_image_reason or "").strip()
        case.image_flag = f"possibly reused ({reason})" if reason else "possibly reused"

    return case


def see(case: Case) -> Case:
    """Inspect attached photos (if any) and populate water_depth, hazards, and image_flag."""
    images = _image_attachments(case)
    if not images:
        return case
    extraction = analyze_images(images)
    return _apply_see(case, extraction)

"""Checking and tidying what people type into the help form. Owner: Backend."""
from __future__ import annotations

import re
from typing import Optional

DISTRICTS = [
    "Ampara", "Anuradhapura", "Badulla", "Batticaloa", "Colombo", "Galle", "Gampaha", "Hambantota",
    "Jaffna", "Kalutara", "Kandy", "Kegalle", "Kilinochchi", "Kurunegala", "Mannar", "Matale", "Matara",
    "Monaragala", "Mullaitivu", "Nuwara Eliya", "Polonnaruwa", "Puttalam", "Ratnapura", "Trincomalee", "Vavuniya",
]

WATER_LEVELS = ["ankle", "knee", "waist", "chest", "roof"]


def normalise_phone(raw: Optional[str]) -> Optional[str]:
    """Return a phone number as +94XXXXXXXXX (or +<country>... for numbers abroad), or None if it isn't one.

    Accepts 0771234567, 077 123 4567, 94771234567, +94 77 123 4567, and +<country code> numbers
    for relatives reporting from abroad.
    """
    if not raw:
        return None
    s = raw.strip()
    plus = s.startswith("+")
    digits = re.sub(r"\D", "", s)
    if not digits:
        return None
    if plus:
        return f"+{digits}" if 8 <= len(digits) <= 15 else None
    if digits.startswith("94") and len(digits) == 11:
        return f"+{digits}"
    if digits.startswith("0") and len(digits) == 10:
        return f"+94{digits[1:]}"
    if len(digits) == 9 and digits[0] != "0":  # 771234567
        return f"+94{digits}"
    return None


def clean_district(raw: Optional[str]) -> Optional[str]:
    if not raw:
        return None
    name = raw.strip()
    if name.lower().endswith(" district"):
        name = name[: -len(" district")].strip()
    for d in DISTRICTS:
        if d.lower() == name.lower():
            return d
    return None


def clean_text(raw: Optional[str], limit: int = 1000) -> Optional[str]:
    if raw is None:
        return None
    s = raw.strip()
    return s[:limit] if s else None


def split_list(raw: Optional[str], allowed: set[str]) -> list[str]:
    """Form checkboxes arrive as "elderly,child"; keep only known values, in order, without repeats."""
    if not raw:
        return []
    out: list[str] = []
    for part in raw.split(","):
        v = part.strip().lower()
        if v in allowed and v not in out:
            out.append(v)
    return out

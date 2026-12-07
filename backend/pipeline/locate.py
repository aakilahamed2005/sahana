"""Step 2: Locate, plus the location check. Owner: AI / Backend.

1. Find the place named in the message on the map:
   Google Places API (New) text search, limited to Sri Lanka, then the Geocoding API as a backup.
2. Compare it with the sender's phone GPS, if shared. A big difference is FLAGGED for a person,
   never rejected: people often ask for help for family somewhere else.
3. Choose the pin: the place in the message (where help is needed) when one was found,
   otherwise the sender's GPS.

Needs GOOGLE_MAPS_API_KEY in .env with "Places API (New)" and "Geocoding API" enabled.
Without a key, only GPS is used and the check reports what it can.
"""
from __future__ import annotations

import logging
import math
from dataclasses import dataclass
from typing import Optional

import requests

import config
from pipeline.schema import Case

log = logging.getLogger("sahana.locate")

# Sri Lanka's bounding box (with a little sea around it)
SL_LOW = (5.85, 79.45)
SL_HIGH = (9.95, 81.95)

PLACES_URL = "https://places.googleapis.com/v1/places:searchText"
GEOCODE_URL = "https://maps.googleapis.com/maps/api/geocode/json"
NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
NOMINATIM_HEADERS = {"User-Agent": "SahanaDisasterResponse/1.0"}

# Broad results (a whole district or town) are less useful for a rescue team than a landmark.
BROAD_PLACE_TYPES = {"country", "administrative_area_level_1", "administrative_area_level_2", "locality", "sublocality"}
GEOCODE_CONFIDENCE = {"ROOFTOP": 0.95, "RANGE_INTERPOLATED": 0.8, "GEOMETRIC_CENTER": 0.55, "APPROXIMATE": 0.35}

CHECK_TEXT = {
    "match": "GPS and message agree",
    "nearby": "GPS is near the place in the message",
    "differs": "GPS is far from the place in the message: may be reporting for someone else; call to confirm",
    "abroad": "Sent from outside Sri Lanka: often a relative reporting for family; call to confirm",
    "gps_only": "Only the phone's GPS: the message names no place",
    "message_only": "Only the place in the message: no GPS shared",
    "none": "No location yet",
}


@dataclass
class Place:
    lat: float
    lng: float
    name: str
    confidence: float
    district: Optional[str] = None


def _district_from_components(components: list[dict], name_key: str) -> Optional[str]:
    """Sri Lankan districts are administrative_area_level_2 in Google's address data."""
    from pipeline.forms import clean_district

    for comp in components or []:
        if "administrative_area_level_2" in (comp.get("types") or []):
            return clean_district(comp.get(name_key))
    return None


def in_sri_lanka(lat: float, lng: float) -> bool:
    return SL_LOW[0] <= lat <= SL_HIGH[0] and SL_LOW[1] <= lng <= SL_HIGH[1]


def distance_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Great-circle distance (haversine)."""
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def _places_search(query: str) -> Optional[Place]:
    body = {
        "textQuery": query,
        "regionCode": "LK",
        "languageCode": "en",
        "maxResultCount": 1,
        "locationRestriction": {
            "rectangle": {
                "low": {"latitude": SL_LOW[0], "longitude": SL_LOW[1]},
                "high": {"latitude": SL_HIGH[0], "longitude": SL_HIGH[1]},
            }
        },
    }
    headers = {
        "X-Goog-Api-Key": config.GOOGLE_MAPS_API_KEY,
        "X-Goog-FieldMask": "places.displayName,places.formattedAddress,places.location,places.types,places.addressComponents",
    }
    r = requests.post(PLACES_URL, json=body, headers=headers, timeout=10)
    r.raise_for_status()
    places = r.json().get("places") or []
    if not places:
        return None
    p = places[0]
    types = set(p.get("types") or [])
    broad = bool(types & BROAD_PLACE_TYPES)
    name = (p.get("displayName") or {}).get("text") or p.get("formattedAddress") or query
    district = _district_from_components(p.get("addressComponents") or [], "longText")
    return Place(p["location"]["latitude"], p["location"]["longitude"], name, 0.5 if broad else 0.85, district)


def _geocode(query: str) -> Optional[Place]:
    params = {"address": query, "components": "country:LK", "key": config.GOOGLE_MAPS_API_KEY}
    r = requests.get(GEOCODE_URL, params=params, timeout=10)
    r.raise_for_status()
    data = r.json()
    if data.get("status") != "OK" or not data.get("results"):
        return None
    top = data["results"][0]
    loc = top["geometry"]["location"]
    conf = GEOCODE_CONFIDENCE.get(top["geometry"].get("location_type", ""), 0.4)
    district = _district_from_components(top.get("address_components") or [], "long_name")
    return Place(loc["lat"], loc["lng"], top.get("formatted_address", query), conf, district)


def _nominatim_query(query: str) -> Optional[Place]:
    from pipeline.forms import clean_district

    params = {
        "q": query,
        "format": "json",
        "countrycodes": "lk",
        "addressdetails": 1,
        "limit": 1,
    }
    r = requests.get(NOMINATIM_URL, params=params, headers=NOMINATIM_HEADERS, timeout=10)
    r.raise_for_status()
    results = r.json() or []
    if not results:
        return None
    top = results[0]
    lat = float(top["lat"])
    lng = float(top["lon"])
    addr = top.get("address") or {}
    district = clean_district(addr.get("state_district") or addr.get("county"))
    addresstype = (top.get("addresstype") or top.get("type") or "").lower()
    broad = addresstype in {"country", "state", "region", "county", "district", "city", "town", "administrative"}
    name = top.get("name") or top.get("display_name") or query
    return Place(lat, lng, name, 0.5 if broad else 0.75, district)


def _nominatim_search(query: str) -> Optional[Place]:
    """Free OpenStreetMap Nominatim search scoped to Sri Lanka when Google Maps key is unset."""
    cleaned = query.strip()
    if cleaned.lower().endswith(", sri lanka"):
        cleaned = cleaned[: -len(", sri lanka")].strip()
    elif cleaned.lower().endswith("sri lanka"):
        cleaned = cleaned[: -len("sri lanka")].strip(" ,")
    if not cleaned:
        return None

    place = _nominatim_query(f"{cleaned}, Sri Lanka")
    if place:
        return place

    # If a specific landmark wasn't indexed in OSM, fall back to the town/last comma part.
    if "," in cleaned:
        broader = cleaned.split(",", 1)[1].strip()
        if broader:
            place = _nominatim_query(f"{broader}, Sri Lanka")
            if place:
                place.confidence = min(place.confidence, 0.5)
                return place
    return None


def find_place(query: str) -> Optional[Place]:
    """Places API first (best for landmarks), Geocoding as backup, Nominatim if no Maps key. Never raises."""
    if not query.strip():
        return None
    searches = (_places_search, _geocode) if config.GOOGLE_MAPS_API_KEY else (_nominatim_search,)
    for search in searches:
        try:
            place = search(query)
            if place and in_sri_lanka(place.lat, place.lng):
                return place
        except (requests.RequestException, ValueError, KeyError, TypeError) as e:
            log.warning("%s failed for %r: %s", search.__name__, query, e)
    return None


def locate(case: Case) -> Case:
    """Fill in the pin, what was matched, and the location check. Changes the case in place."""
    query = case.location_query or case.location_text
    if not query and case.address_text:
        query = ", ".join(p for p in (case.address_text, case.district, "Sri Lanka") if p)
    place = find_place(query) if query else None
    if place is None and case.district:
        # Nothing more precise: the district the sender chose, as a rough pin.
        place = find_place(f"{case.district} District, Sri Lanka")
        if place:
            place.confidence = min(place.confidence, 0.3)
            place.name = f"{case.district} District (rough)"
    if place:
        case.message_lat, case.message_lng, case.located_name = place.lat, place.lng, place.name
        if not case.district and place.district:
            case.district = place.district

    has_gps = case.sender_lat is not None and case.sender_lng is not None

    # The check
    if has_gps and not in_sri_lanka(case.sender_lat, case.sender_lng):  # type: ignore[arg-type]
        case.location_check = "abroad"
    elif has_gps and place:
        km = distance_km(case.sender_lat, case.sender_lng, place.lat, place.lng)  # type: ignore[arg-type]
        case.location_distance_km = round(km, 1)
        if km <= config.LOCATION_MATCH_KM:
            case.location_check = "match"
        elif km <= config.LOCATION_NEARBY_KM:
            case.location_check = "nearby"
        else:
            case.location_check = "differs"
    elif has_gps:
        case.location_check = "gps_only"
    elif place:
        case.location_check = "message_only"
    else:
        case.location_check = "none"

    # The pin: where help is needed.
    if place and case.location_check != "match":
        # The message names the place in need; GPS may be a relative's phone elsewhere.
        case.lat, case.lng, case.location_source = place.lat, place.lng, "message"
        case.location_confidence = round(place.confidence * (0.5 + 0.5 * case.confidence.location), 2)
    elif has_gps and case.location_check != "abroad":
        # GPS agrees with the message (or the message names no place): the phone is the most precise.
        case.lat, case.lng, case.location_source = case.sender_lat, case.sender_lng, "gps"
        case.location_confidence = 1.0 if case.location_check == "match" else 0.8
    else:
        case.lat = case.lng = None
        case.location_source = None
        case.location_confidence = 0.0

    return case


def check_description(case: Case) -> str:
    text = CHECK_TEXT.get(case.location_check or "none", "")
    if case.location_distance_km is not None and case.location_check in ("match", "nearby", "differs"):
        text += f" ({case.location_distance_km} km apart)"
    return text

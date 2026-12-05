"""River levels: the Irrigation Department's gauging stations, their flood thresholds and readings. Owner: Backend.

Stations, thresholds and past readings ship in flood/river_gauges.json (from published reports).
Readings added later (POST /api/flood/readings) are kept in backend/data/flood_readings.json.
"""
from __future__ import annotations

import json
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

import config

router = APIRouter(prefix="/api/flood", tags=["flood"])

SEED = Path(__file__).resolve().parent / "river_gauges.json"
ADDED = config.DATA_DIR / "flood_readings.json"
_lock = threading.Lock()


class Reading(BaseModel):
    station_id: str
    time: str
    level: float
    source: str = ""
    source_url: Optional[str] = None


class NewReading(BaseModel):
    station_id: str
    level: float = Field(ge=-5, le=100)
    time: Optional[str] = None  # ISO time; defaults to now
    source: str = "Entered by a coordinator"


def _load() -> dict:
    data = json.loads(SEED.read_text(encoding="utf-8"))
    if ADDED.exists():
        data["readings"] += json.loads(ADDED.read_text(encoding="utf-8") or "[]")
    return data


def _parse(t: str) -> datetime:
    dt = datetime.fromisoformat(t)
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def status_of(level: Optional[float], st: dict) -> str:
    if level is None:
        return "no_reading"
    if level >= st["major"]:
        return "major"
    if level >= st["minor"]:
        return "minor"
    if level >= st["alert"]:
        return "alert"
    return "normal"


def _station_view(st: dict, readings: list[dict]) -> dict:
    own = sorted((r for r in readings if r["station_id"] == st["id"]), key=lambda r: _parse(r["time"]))
    latest = own[-1] if own else None
    previous = own[-2] if len(own) > 1 else None
    trend = None
    if latest and previous:
        diff = latest["level"] - previous["level"]
        trend = "rising" if diff > 0.02 else "falling" if diff < -0.02 else "steady"
    level = latest["level"] if latest else None
    return {
        **st,
        "latest": latest,
        "previous": previous,
        "trend": trend,
        "status": status_of(level, st),
        "pct_of_major": round(level / st["major"] * 100) if level is not None and st["major"] else None,
        "reading_count": len(own),
    }


@router.get("/stations")
def stations() -> dict:
    data = _load()
    views = [_station_view(st, data["readings"]) for st in data["stations"]]
    times = [_parse(v["latest"]["time"]) for v in views if v["latest"]]
    return {"stations": views, "latest_reading_at": max(times).isoformat() if times else None, "about": data["about"]}


@router.get("/stations/{station_id}/readings", response_model=list[Reading])
def station_readings(station_id: str) -> list[dict]:
    data = _load()
    if not any(s["id"] == station_id for s in data["stations"]):
        raise HTTPException(404, "No gauging station with that id.")
    own = [r for r in data["readings"] if r["station_id"] == station_id]
    return sorted(own, key=lambda r: _parse(r["time"]))


@router.get("/events")
def events() -> list[dict]:
    """Past flood events, each with the highest reading at every station during it."""
    data = _load()
    stations_by_id = {s["id"]: s for s in data["stations"]}
    out = []
    for ev in data["events"]:
        start = _parse(ev["start"] + "T00:00:00+05:30")
        end = _parse(ev["end"] + "T23:59:59+05:30")
        peaks: dict[str, dict] = {}
        for r in data["readings"]:
            t = _parse(r["time"])
            if start <= t <= end and (r["station_id"] not in peaks or r["level"] > peaks[r["station_id"]]["level"]):
                peaks[r["station_id"]] = r
        rows = []
        for sid, r in peaks.items():
            st = stations_by_id[sid]
            rows.append({
                "station_id": sid, "station": st["station"], "river": st["river"], "basin": st["basin"],
                "unit": st["unit"], "alert": st["alert"], "minor": st["minor"], "major": st["major"],
                "peak": r["level"], "peak_time": r["time"], "source": r["source"], "source_url": r.get("source_url"),
                "status": status_of(r["level"], st), "pct_of_major": round(r["level"] / st["major"] * 100),
            })
        rows.sort(key=lambda x: x["pct_of_major"], reverse=True)
        out.append({**ev, "peaks": rows})
    return out


@router.post("/readings", response_model=Reading)
def add_reading(body: NewReading) -> dict:
    """A coordinator types in a reading from the latest Irrigation Department report."""
    data = _load()
    if not any(s["id"] == body.station_id for s in data["stations"]):
        raise HTTPException(404, "No gauging station with that id.")
    reading = {
        "station_id": body.station_id,
        "time": body.time or datetime.now(timezone.utc).isoformat(),
        "level": body.level,
        "source": body.source,
        "source_url": None,
    }
    with _lock:
        config.DATA_DIR.mkdir(parents=True, exist_ok=True)
        added = json.loads(ADDED.read_text(encoding="utf-8") or "[]") if ADDED.exists() else []
        added.append(reading)
        ADDED.write_text(json.dumps(added, indent=1, ensure_ascii=False), encoding="utf-8")
    return reading

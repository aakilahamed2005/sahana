"""Quick test: send a batch of sample messages (and any voice notes) to the running API.

Start the backend first (uvicorn main:app --reload --port 8000), then from the repo root:
    pip install requests
    python eval/quick_test.py                # text messages from eval/quick_messages.json
    python eval/quick_test.py --audio        # also every file in spike/audio/

Prints a pass/check table and writes eval/quick_results.csv.
This is a smoke test, not the real evaluation: the 120-message set comes later.
"""
from __future__ import annotations

import argparse
import csv
import json
import sys
import time
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
API = "http://localhost:8000/api/messages"
MESSAGES = ROOT / "eval" / "quick_messages.json"
AUDIO_DIR = ROOT / "spike" / "audio"
OUT = ROOT / "eval" / "quick_results.csv"
AUDIO_EXT = {".ogg", ".opus", ".mp3", ".wav", ".m4a", ".webm"}


def check(case: dict, expect: dict) -> list[str]:
    """Return a list of mismatches between the case and what we expected."""
    problems = []
    for key, want in expect.items():
        if key == "missing":
            for field in want:
                if field not in " ".join(case.get("missing_fields", [])):
                    problems.append(f"missing_fields should include {field}")
        elif isinstance(want, list):
            got = case.get(key) or []
            lost = [w for w in want if w not in got]
            if lost:
                problems.append(f"{key} missing {lost} (got {got})")
        else:
            got = case.get(key)
            if got != want:
                problems.append(f"{key}: expected {want!r}, got {got!r}")
    return problems


def send(text: str | None = None, audio: Path | None = None) -> tuple[dict | None, float, str]:
    start = time.time()
    try:
        if audio:
            with open(audio, "rb") as f:
                r = requests.post(API, files={"file": (audio.name, f)}, data={"source": "web"}, timeout=180)
        else:
            r = requests.post(API, data={"text": text, "source": "web"}, timeout=180)
        secs = time.time() - start
        if r.ok:
            return r.json(), secs, ""
        return None, secs, f"HTTP {r.status_code}: {r.text[:200]}"
    except requests.RequestException as e:
        return None, time.time() - start, str(e)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--audio", action="store_true", help="also send voice notes from spike/audio/")
    args = parser.parse_args()

    try:
        requests.get("http://localhost:8000/health", timeout=5)
    except requests.RequestException:
        sys.exit("The backend is not running. Start it with: uvicorn main:app --reload --port 8000")

    rows = []
    for msg in json.loads(MESSAGES.read_text(encoding="utf-8")):
        case, secs, err = send(text=msg["text"])
        problems = check(case, msg["expect"]) if case else [err]
        rows.append({
            "id": msg["id"], "seconds": round(secs, 1), "result": "OK" if not problems else "CHECK",
            "problems": "; ".join(problems), "summary_en": (case or {}).get("summary_en", ""),
            "language": (case or {}).get("language", ""), "people_count": (case or {}).get("people_count", ""),
            "location_text": (case or {}).get("location_text", ""), "meaning": msg["meaning"],
        })
        print(f"{rows[-1]['result']:5} {msg['id']:24} {secs:5.1f}s  {rows[-1]['problems'] or rows[-1]['summary_en']}")

    if args.audio:
        for audio in sorted(p for p in AUDIO_DIR.glob("*") if p.suffix.lower() in AUDIO_EXT):
            case, secs, err = send(audio=audio)
            rows.append({
                "id": audio.name, "seconds": round(secs, 1), "result": "LISTEN" if case else "ERROR",
                "problems": err, "summary_en": (case or {}).get("summary_en", ""),
                "language": (case or {}).get("language", ""), "people_count": (case or {}).get("people_count", ""),
                "location_text": (case or {}).get("location_text", ""), "meaning": "compare with what was said",
            })
            print(f"{rows[-1]['result']:6} {audio.name:24} {secs:5.1f}s  {err or rows[-1]['summary_en']}")

    with open(OUT, "w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)

    ok = sum(r["result"] == "OK" for r in rows)
    texts = sum(r["result"] in ("OK", "CHECK") for r in rows)
    print(f"\n{ok}/{texts} text messages matched. Details: {OUT}")


if __name__ == "__main__":
    main()

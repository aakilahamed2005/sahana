"""Step 6: ADK agent asks the sender for missing fields in their language. Owner: Backend."""
from __future__ import annotations

import asyncio
import json
import logging
import os
import threading
import uuid
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from typing import Literal, Optional

from google.adk.agents import Agent
from google.adk.runners import InMemoryRunner
from google.genai import types
from pydantic import BaseModel

import config
from pipeline.schema import Case, Language

log = logging.getLogger("sahana.followup")

_APP_NAME = "sahana_followup"

_FALLBACK_TEMPLATES: dict[str, dict[str, str]] = {
    "location": {
        "si": "කරුණාකර උදව් අවශ්‍ය ස්ථානයේ ලිපිනය හෝ ආසන්නම පාසල, පන්සල හෝ හන්දිය සඳහන් කරන්න.",
        "ta": "தயவுசெய்து உதவி தேவையான இடத்தின் முகவரி அல்லது அருகிலுள்ள பள்ளி, கோவில் அல்லது சந்திப்பைத் தெரிவிக்கவும்.",
        "en": "Could you please share the exact address or nearest landmark (temple, school, junction) where help is needed?",
        "mixed": "Karunakara udaw awashya thana hariyatama kiyanna (road eka ho lagama school/temple/junction eka).",
    },
    "people_count": {
        "si": "එම ස්ථානයේ මුළු කී දෙනෙක් සිටීද (දරුවන් සහ වැඩිහිටියන් ඇතුළුව)?",
        "ta": "அந்த இடத்தில் மொத்தம் எத்தனை பேர் உள்ளனர் (குழந்தைகள் மற்றும் முதியவர்கள் உட்பட)?",
        "en": "How many people in total are at that location (including children and elderly)?",
        "mixed": "Ethanata mulin keedenek innawada (lamai saha wedihitiyan athuluwa)?",
    },
}


class FollowupQuestion(BaseModel):
    """Cached single clarifying question for a case."""

    needed: bool
    target_field: Optional[Literal["location", "people_count"]] = None
    language: Language = Language.en
    question: Optional[str] = None


class _FollowupCache:
    """Thread-safe cache for FollowupQuestion keyed by case_id (persists to followups.json when STORE=file)."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._items: dict[str, FollowupQuestion] = {}
        self._loaded_path = None
        self._load()

    def _path(self):
        return config.DATA_DIR / "followups.json"

    def _load(self) -> None:
        if config.STORE != "file":
            return
        path = self._path()
        self._loaded_path = path
        if path.exists():
            try:
                raw = json.loads(path.read_text(encoding="utf-8") or "{}")
                self._items = {k: FollowupQuestion.model_validate(v) for k, v in raw.items()}
            except Exception as e:  # noqa: BLE001
                log.warning("could not load followups cache: %s", e)

    def _persist(self) -> None:
        if config.STORE != "file":
            return
        path = self._path()
        config.DATA_DIR.mkdir(parents=True, exist_ok=True)
        payload = {k: v.model_dump(mode="json") for k, v in self._items.items()}
        tmp = path.with_suffix(".tmp")
        tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
        tmp.replace(path)

    def get(self, case_id: str) -> Optional[FollowupQuestion]:
        with self._lock:
            if config.STORE == "file" and self._loaded_path != self._path():
                self._load()
            item = self._items.get(case_id)
            return item.model_copy(deep=True) if item else None

    def set(self, case_id: str, result: FollowupQuestion) -> FollowupQuestion:
        with self._lock:
            if config.STORE == "file" and self._loaded_path != self._path():
                self._load()
            self._items[case_id] = result.model_copy(deep=True)
            self._persist()
        return result

    def delete(self, case_id: str) -> None:
        with self._lock:
            if config.STORE == "file" and self._loaded_path != self._path():
                self._load()
            if case_id in self._items:
                del self._items[case_id]
                self._persist()


_cache = _FollowupCache()


@lru_cache
def _prompt() -> str:
    return (config.PROMPTS_DIR / "followup.md").read_text(encoding="utf-8")


def detect_clarification_gap(case: Case) -> Optional[Literal["location", "people_count"]]:
    """Return the single highest-priority low-confidence/missing field, or None."""
    threshold = config.FOLLOWUP_CONFIDENCE_THRESHOLD
    location_low = (
        case.lat is None
        or case.location_confidence < threshold
        or case.location_check in ("none", "differs", "abroad")
    )
    if location_low:
        return "location"

    headcount_low = (
        case.people_count is None
        or case.confidence.people_count < threshold
        or "people_count" in case.missing_fields
    )
    if headcount_low:
        return "people_count"

    return None


def _fallback_question(target_field: Literal["location", "people_count"], language: Language) -> str:
    return _FALLBACK_TEMPLATES[target_field].get(language.value, _FALLBACK_TEMPLATES[target_field]["en"])


def build_followup_agent() -> Agent:
    """Create the Google ADK agent that drafts a single clarifying question."""
    if config.GEMINI_API_KEY:
        os.environ.setdefault("GOOGLE_API_KEY", config.GEMINI_API_KEY)
    return Agent(
        name="sahana_followup_agent",
        model=config.GEMINI_MODEL,
        description="Drafts one concise flood-triage clarifying question in the sender's language.",
        instruction=_prompt(),
        output_schema=FollowupQuestion,
    )


async def _run_adk_agent(case: Case, target_field: Literal["location", "people_count"], language: Language) -> FollowupQuestion:
    agent = build_followup_agent()
    runner = InMemoryRunner(agent=agent, app_name=_APP_NAME)
    session_id = uuid.uuid4().hex
    await runner.session_service.create_session(app_name=_APP_NAME, user_id="sahana", session_id=session_id)

    context = {
        "target_field": target_field,
        "language": language.value,
        "summary_en": case.summary_en,
        "transcript_original": case.transcript_original,
        "location_text": case.location_text,
        "location_check": case.location_check,
        "people_count": case.people_count,
    }
    message = types.Content(
        role="user",
        parts=[types.Part.from_text(text=f"Draft one clarifying question for:\n{json.dumps(context, ensure_ascii=False)}")],
    )

    final_text = ""
    async for event in runner.run_async(user_id="sahana", session_id=session_id, new_message=message):
        if event.is_final_response() and event.content and event.content.parts:
            final_text = "".join(part.text or "" for part in event.content.parts).strip()

    if not final_text:
        raise RuntimeError("ADK follow-up agent returned an empty response")

    parsed = FollowupQuestion.model_validate_json(final_text)
    if not parsed.question:
        raise RuntimeError("ADK follow-up agent returned empty question")
    return FollowupQuestion(
        needed=True,
        target_field=target_field,
        language=language,
        question=parsed.question.strip(),
    )


async def draft_followup_async(case: Case) -> FollowupQuestion:
    """Determine if clarification is needed and draft one targeted question via ADK (with fallback)."""
    gap = detect_clarification_gap(case)
    lang = case.language or Language.en
    if gap is None:
        result = FollowupQuestion(needed=False, target_field=None, language=lang, question=None)
        return _cache.set(case.id, result)

    if not config.GEMINI_API_KEY:
        result = FollowupQuestion(
            needed=True,
            target_field=gap,
            language=lang,
            question=_fallback_question(gap, lang),
        )
        return _cache.set(case.id, result)

    try:
        result = await asyncio.wait_for(
            _run_adk_agent(case, gap, lang),
            timeout=float(config.GEMINI_TIMEOUT_SECONDS),
        )
    except Exception as e:  # noqa: BLE001 - fail-safe fallback ensures no crash on transient ADK/Gemini errors
        log.warning("ADK followup failed for %s, using fallback template: %s", case.id, e)
        result = FollowupQuestion(
            needed=True,
            target_field=gap,
            language=lang,
            question=_fallback_question(gap, lang),
        )

    return _cache.set(case.id, result)


def _run_sync(coro):
    try:
        asyncio.get_running_loop()
    except RuntimeError:
        return asyncio.run(coro)
    with ThreadPoolExecutor(max_workers=1) as pool:
        return pool.submit(asyncio.run, coro).result()


def draft_followup(case: Case) -> FollowupQuestion:
    """Synchronous entry point: draft and cache one clarifying question if needed."""
    gap = detect_clarification_gap(case)
    lang = case.language or Language.en
    if gap is None:
        return _cache.set(case.id, FollowupQuestion(needed=False, target_field=None, language=lang, question=None))
    if not config.GEMINI_API_KEY:
        return _cache.set(
            case.id,
            FollowupQuestion(
                needed=True,
                target_field=gap,
                language=lang,
                question=_fallback_question(gap, lang),
            ),
        )
    return _run_sync(draft_followup_async(case))


def get_cached_followup(case_id: str) -> Optional[FollowupQuestion]:
    """Return the pre-computed FollowupQuestion for case_id without calling ADK/Gemini."""
    return _cache.get(case_id)


def clear_cached_followup(case_id: str) -> None:
    """Clear any cached follow-up question when the citizen submits new information."""
    _cache.delete(case_id)

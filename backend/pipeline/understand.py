"""Step 1: Gemini reads audio / text / image and returns a CaseExtraction. Owner: AI."""
from __future__ import annotations

import time
from functools import lru_cache
from typing import Optional

from google import genai
from google.genai import types

import config
from pipeline.schema import CaseExtraction

# File extensions Gemini may not recognise from the browser's content type.
EXTENSION_MIME = {
    ".ogg": "audio/ogg",
    ".oga": "audio/ogg",
    ".opus": "audio/ogg",   # WhatsApp / Telegram voice notes are Ogg Opus
    ".mp3": "audio/mp3",
    ".wav": "audio/wav",
    ".m4a": "audio/mp4",    # converted to WAV before sending (pipeline/audio.py)
    ".mp4": "audio/mp4",
    ".aac": "audio/aac",
    ".webm": "audio/webm",  # browser microphone recordings, converted to WAV
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
}


def guess_mime(filename: str, content_type: Optional[str]) -> str:
    """Pick a MIME type Gemini accepts, preferring the file extension for voice notes."""
    name = (filename or "").lower()
    for ext, mime in EXTENSION_MIME.items():
        if name.endswith(ext):
            return mime
    if content_type and content_type != "application/octet-stream":
        return content_type.split(";")[0]
    raise ValueError(f"Unsupported file type: {filename}")


@lru_cache
def _client() -> genai.Client:
    if not config.GEMINI_API_KEY:
        raise RuntimeError("GEMINI_API_KEY is missing from .env")
    # A time limit per call, so an overloaded model can't hang the request for minutes.
    return genai.Client(
        api_key=config.GEMINI_API_KEY,
        http_options=types.HttpOptions(timeout=config.GEMINI_TIMEOUT_SECONDS * 1000),
    )


@lru_cache
def _prompt() -> str:
    return (config.PROMPTS_DIR / "understand.md").read_text(encoding="utf-8")


def understand(
    text: Optional[str] = None,
    media: Optional[bytes] = None,
    mime_type: Optional[str] = None,
    attachments: Optional[list[tuple[bytes, str]]] = None,
    form_details: Optional[str] = None,
) -> CaseExtraction:
    """Send one request to Gemini and get a typed case back.

    text: what the sender wrote. attachments: (bytes, mime) for each voice note or photo
    (media/mime_type is the single-file form, kept for older callers).
    form_details: answers from the help form, which Gemini should treat as stated facts.
    """
    files = list(attachments or [])
    if media:
        files.append((media, mime_type or "application/octet-stream"))
    if not text and not files and not form_details:
        raise ValueError("A request needs text, a file, or form answers")

    parts: list = []
    for data, mime in files:
        parts.append(types.Part.from_bytes(data=data, mime_type=mime))
    if text:
        parts.append(f"Message text:\n{text}")
    if form_details:
        parts.append(f"Answers the sender gave on the help form (treat these as stated facts):\n{form_details}")
    parts.append(_prompt())

    response = generate_with_retry(
        contents=parts,
        gen_config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=CaseExtraction,
            temperature=0,
            # Less "thinking" = much faster answers. Extraction doesn't need deep reasoning.
            thinking_config=(
                types.ThinkingConfig(thinking_level=config.GEMINI_THINKING_LEVEL)
                if config.GEMINI_THINKING_LEVEL
                else None
            ),
        ),
    )
    return CaseExtraction.model_validate_json(response.text)


# Errors that mean "busy, try again", not "your request is wrong".
RETRYABLE_CODES = {429, 500, 503, 504}


def _is_retryable(error: Exception) -> bool:
    for err in (error, getattr(error, "__cause__", None)):
        if err is None:
            continue
        code = getattr(err, "code", None) or getattr(err, "status_code", None)
        if code in RETRYABLE_CODES:
            return True
        text_lower = str(err).lower()
        name = type(err).__name__.lower()
        if (
            "timeout" in name
            or "remoteprotocolerror" in name
            or "protocolerror" in name
            or "connectionerror" in name
            or any(
                s in text_lower
                for s in (
                    "unavailable",
                    "resource_exhausted",
                    "overloaded",
                    "high demand",
                    "timed out",
                    "server disconnected",
                    "remoteprotocolerror",
                    "connection reset",
                )
            )
        ):
            return True
    return False


def generate_with_retry(contents: list, gen_config: types.GenerateContentConfig, attempts_per_model: int = 2):
    """Call Gemini; on 'busy' errors wait and retry, then fall back to the next model in the list."""
    last_error: Exception | None = None
    for model in config_models():
        model_config = gen_config
        for attempt in range(attempts_per_model):
            try:
                return _client().models.generate_content(model=model, contents=contents, config=model_config)
            except Exception as e:  # noqa: BLE001 - we re-raise anything that isn't "busy"
                if _rejects_thinking_setting(e) and model_config.thinking_config is not None:
                    # This model doesn't accept that thinking level: retry it with its default.
                    model_config = model_config.model_copy(update={"thinking_config": None})
                    continue
                if not _is_retryable(e):
                    raise
                last_error = e
                time.sleep(min(2 ** attempt, 8))  # 1s, 2s, 4s
    raise RuntimeError(f"Gemini is busy on all models, try again shortly: {last_error}")


def _rejects_thinking_setting(error: Exception) -> bool:
    code = getattr(error, "code", None) or getattr(error, "status_code", None)
    return code == 400 and "thinking" in str(error).lower()


def config_models() -> list[str]:
    """Main model first, then the fallbacks from .env (GEMINI_FALLBACK_MODELS, comma-separated)."""
    models = [config.GEMINI_MODEL] + config.GEMINI_FALLBACK_MODELS
    return list(dict.fromkeys(m for m in models if m))  # keep order, drop duplicates

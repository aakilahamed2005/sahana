"""Convert voice notes Gemini may not accept (browser WebM, iPhone M4A) to WAV with ffmpeg.

Gemini reads WAV, MP3, AIFF, AAC, OGG and FLAC. Browsers often record WebM, and phones send M4A.
If ffmpeg isn't installed, the audio is sent as it is and Gemini may reject it.
Install ffmpeg: Windows `winget install ffmpeg`, Mac `brew install ffmpeg`, Linux `apt install ffmpeg`.
"""
from __future__ import annotations

import shutil
import subprocess
import tempfile
from pathlib import Path

NEEDS_CONVERSION = {"audio/webm", "audio/mp4", "video/webm", "video/mp4"}
SUFFIX = {"audio/webm": ".webm", "video/webm": ".webm", "audio/mp4": ".m4a", "video/mp4": ".mp4"}


def ffmpeg_available() -> bool:
    return shutil.which("ffmpeg") is not None


def to_supported_audio(data: bytes, mime: str) -> tuple[bytes, str]:
    """Return (data, mime) in a format Gemini accepts. Converts only when needed and possible."""
    if mime not in NEEDS_CONVERSION or not ffmpeg_available():
        return data, mime

    with tempfile.TemporaryDirectory() as tmp:
        src = Path(tmp) / f"in{SUFFIX.get(mime, '.bin')}"
        dst = Path(tmp) / "out.wav"
        src.write_bytes(data)
        result = subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", str(src), "-vn", "-ac", "1", "-ar", "16000", str(dst)],
            capture_output=True,
            timeout=60,
        )
        if result.returncode != 0 or not dst.exists():
            return data, mime  # leave it; Gemini will say if it can't read it
        return dst.read_bytes(), "audio/wav"

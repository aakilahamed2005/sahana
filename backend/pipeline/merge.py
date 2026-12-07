"""Step 4: embeddings + distance + time -> cluster_id for duplicate reports. Owner: Backend."""
from __future__ import annotations

import logging
import math
import time
from datetime import datetime, timezone
from typing import Optional

from google.genai import types

import config
from pipeline.locate import distance_km
from pipeline.rank import rank
from pipeline.schema import AiStatus, Case
from pipeline.understand import _client, _is_retryable
from store.firestore import store

log = logging.getLogger("sahana.merge")


def _parse_iso(ts: str) -> Optional[datetime]:
    if not ts:
        return None
    try:
        dt = datetime.fromisoformat(ts.replace("Z", "+00:00"))
        return dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)
    except ValueError:
        return None


def _within_window(a: Case, b: Case, max_hours: float = config.MERGE_WINDOW_HOURS) -> bool:
    """Return True if two cases were created within max_hours of each other."""
    dt_a, dt_b = _parse_iso(a.created_at), _parse_iso(b.created_at)
    if dt_a is None or dt_b is None:
        return True
    return abs((dt_a - dt_b).total_seconds()) <= max_hours * 3600.0


def _case_embed_text(case: Case) -> str:
    """Build a canonical cross-lingual text representation for semantic similarity."""
    parts: list[str] = []
    if case.summary_en:
        parts.append(case.summary_en.strip())
    if case.transcript_original and case.transcript_original.strip() != (case.summary_en or "").strip():
        parts.append(case.transcript_original.strip())
    place = case.located_name or case.location_text or case.address_text or ""
    if place:
        parts.append(f"Location: {place.strip()}")
    if case.hazards:
        parts.append("Hazards: " + ", ".join(h.value for h in case.hazards))
    if case.needs:
        parts.append("Needs: " + ", ".join(n.value for n in case.needs))
    return "\n".join(parts).strip()


def _spatial_candidates(
    case: Case,
    existing: list[Case],
    radius_km: float = config.MERGE_RADIUS_KM,
) -> list[Case]:
    """Pre-filter active, completed cases within radius_km (default 500m) and time window."""
    if case.lat is None or case.lng is None:
        return []

    candidates: list[Case] = []
    for other in existing:
        if other.id == case.id:
            continue
        if other.status == "resolved" or other.ai_status != AiStatus.done:
            continue
        if other.lat is None or other.lng is None:
            continue
        if not _within_window(case, other):
            continue
        if distance_km(case.lat, case.lng, other.lat, other.lng) <= radius_km:
            candidates.append(other)
    return candidates


def _embed_texts(texts: list[str], attempts: int = 2) -> list[list[float]]:
    """Batch-embed texts using Gemini Embeddings with retry on transient errors."""
    last_error: Optional[Exception] = None
    for attempt in range(attempts):
        try:
            response = _client().models.embed_content(
                model=config.GEMINI_EMBEDDING_MODEL,
                contents=texts,
                config=types.EmbedContentConfig(task_type="SEMANTIC_SIMILARITY"),
            )
            return [list(emb.values) for emb in (response.embeddings or [])]
        except Exception as e:  # noqa: BLE001
            if not _is_retryable(e):
                raise
            last_error = e
            time.sleep(min(2**attempt, 4))
    raise RuntimeError(f"Gemini embeddings busy: {last_error}")


def _cosine_similarity(a: list[float], b: list[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(y * y for y in b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return dot / (norm_a * norm_b)


def find_duplicate_cluster(case: Case, existing: list[Case]) -> Optional[Case]:
    """Return the closest semantic duplicate within 500m, or None if unique."""
    candidates = _spatial_candidates(case, existing)
    if not candidates:
        return None

    case_text = _case_embed_text(case)
    if not case_text:
        return None

    paired: list[tuple[Case, str]] = []
    for cand in candidates:
        text = _case_embed_text(cand)
        if text:
            paired.append((cand, text))
    if not paired:
        return None

    vectors = _embed_texts([case_text, *(text for _, text in paired)])
    if len(vectors) != len(paired) + 1:
        return None

    target_vec = vectors[0]
    best_case: Optional[Case] = None
    best_sim = -1.0
    for (cand, _), vec in zip(paired, vectors[1:]):
        sim = _cosine_similarity(target_vec, vec)
        if sim > best_sim:
            best_sim = sim
            best_case = cand

    if best_case is not None and best_sim >= config.MERGE_SIMILARITY_THRESHOLD:
        return best_case
    return None


def merge(case: Case, existing: Optional[list[Case]] = None) -> Case:
    """Group duplicate reports across Sinhala, Tamil, and English by spatial + semantic match.

    Preserves DashboardPage's merged_count convention: all cases in a cluster share
    cluster_id, the canonical root case (id == cluster_id) holds the total cluster size
    in merged_count, and secondary reports keep merged_count = 1 to avoid double-counting.
    """
    pool = existing if existing is not None else store.list(limit=500)
    match = find_duplicate_cluster(case, pool)

    if match is None:
        case.cluster_id = case.cluster_id or case.id
        case.merged_count = 1
        return case

    cid = match.cluster_id or match.id
    case.cluster_id = cid
    case.merged_count = 1

    members = [c for c in pool if c.id != case.id and (c.cluster_id == cid or c.id == cid)]
    root = next((c for c in members if c.id == cid), match)
    root.cluster_id = cid
    root.merged_count = len(members) + 1
    rank(root)
    try:
        store.save(root)
    except Exception as e:  # noqa: BLE001
        log.warning("failed to update cluster root %s: %s", root.id, e)

    return case

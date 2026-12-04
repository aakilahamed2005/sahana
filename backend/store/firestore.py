"""Save and read cases. Pick the store with STORE in .env: file (default), firestore or memory. Owner: Backend.

Firestore on your laptop needs Google credentials once:
    gcloud auth application-default login
"""
from __future__ import annotations

import json
import threading
from typing import Optional

import config
from pipeline.schema import AiStatus, Case

COLLECTION = "cases"


class MemoryStore:
    """Keeps cases in RAM. Everything is lost on restart."""

    def __init__(self) -> None:
        self._cases: dict[str, Case] = {}
        self._lock = threading.Lock()

    def save(self, case: Case) -> Case:
        with self._lock:
            self._cases[case.id] = case.model_copy(deep=True)
            self._persist()
        return case

    def get(self, case_id: str) -> Optional[Case]:
        with self._lock:
            c = self._cases.get(case_id)
            return c.model_copy(deep=True) if c else None

    def list(self, limit: int = 500) -> list[Case]:
        with self._lock:
            cases = sorted(self._cases.values(), key=lambda c: c.created_at, reverse=True)
            return [c.model_copy(deep=True) for c in cases[:limit]]

    def list_by_ai_status(self, *statuses: AiStatus) -> list[Case]:
        with self._lock:
            found = [c for c in self._cases.values() if c.ai_status in statuses]
            return [c.model_copy(deep=True) for c in sorted(found, key=lambda c: c.created_at)]

    def _persist(self) -> None:
        """Memory store keeps nothing on disk."""


class FileStore(MemoryStore):
    """Like MemoryStore, but also writes every case to backend/data/cases.json, so restarts keep them."""

    def __init__(self) -> None:
        super().__init__()
        self._path = config.DATA_DIR / "cases.json"
        config.DATA_DIR.mkdir(parents=True, exist_ok=True)
        if self._path.exists():
            raw = json.loads(self._path.read_text(encoding="utf-8") or "[]")
            self._cases = {c["id"]: Case.model_validate(c) for c in raw}

    def _persist(self) -> None:
        data = [c.model_dump(mode="json") for c in self._cases.values()]
        tmp = self._path.with_suffix(".tmp")
        tmp.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
        tmp.replace(self._path)  # write-then-rename so a crash never leaves half a file


class FirestoreStore:
    """Keeps cases in Firestore so they survive restarts and can be shared between servers."""

    def __init__(self) -> None:
        from google.cloud import firestore

        self._fs = firestore
        self._db = firestore.Client(project=config.GOOGLE_CLOUD_PROJECT or None)

    def save(self, case: Case) -> Case:
        self._db.collection(COLLECTION).document(case.id).set(case.model_dump(mode="json"))
        return case

    def get(self, case_id: str) -> Optional[Case]:
        doc = self._db.collection(COLLECTION).document(case_id).get()
        return Case.model_validate(doc.to_dict()) if doc.exists else None

    def list(self, limit: int = 500) -> list[Case]:
        docs = (
            self._db.collection(COLLECTION)
            .order_by("created_at", direction=self._fs.Query.DESCENDING)
            .limit(limit)
            .stream()
        )
        return [Case.model_validate(d.to_dict()) for d in docs]

    def list_by_ai_status(self, *statuses: AiStatus) -> list[Case]:
        docs = (
            self._db.collection(COLLECTION)
            .where("ai_status", "in", [s.value for s in statuses])
            .stream()
        )
        return sorted((Case.model_validate(d.to_dict()) for d in docs), key=lambda c: c.created_at)


def make_store():
    if config.STORE == "firestore":
        return FirestoreStore()
    if config.STORE == "memory":
        return MemoryStore()
    return FileStore()


store = make_store()

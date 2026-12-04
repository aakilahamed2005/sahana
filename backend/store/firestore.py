"""Save and read cases. Firestore when STORE=firestore, otherwise in memory. Owner: Backend.

Firestore on your laptop needs Google credentials once:
    gcloud auth application-default login
"""
from __future__ import annotations

from typing import Optional

import config
from pipeline.schema import Case

COLLECTION = "cases"


class MemoryStore:
    """Keeps cases in RAM. Good for local testing; everything is lost on restart."""

    def __init__(self) -> None:
        self._cases: dict[str, Case] = {}

    def save(self, case: Case) -> Case:
        self._cases[case.id] = case
        return case

    def get(self, case_id: str) -> Optional[Case]:
        return self._cases.get(case_id)

    def list(self, limit: int = 200) -> list[Case]:
        cases = sorted(self._cases.values(), key=lambda c: c.created_at, reverse=True)
        return cases[:limit]


class FirestoreStore:
    """Keeps cases in Firestore so the dashboard can listen to them live."""

    def __init__(self) -> None:
        from google.cloud import firestore

        self._db = firestore.Client(project=config.GOOGLE_CLOUD_PROJECT or None)

    def save(self, case: Case) -> Case:
        self._db.collection(COLLECTION).document(case.id).set(case.model_dump(mode="json"))
        return case

    def get(self, case_id: str) -> Optional[Case]:
        doc = self._db.collection(COLLECTION).document(case_id).get()
        return Case.model_validate(doc.to_dict()) if doc.exists else None

    def list(self, limit: int = 200) -> list[Case]:
        from google.cloud import firestore

        docs = (
            self._db.collection(COLLECTION)
            .order_by("created_at", direction=firestore.Query.DESCENDING)
            .limit(limit)
            .stream()
        )
        return [Case.model_validate(d.to_dict()) for d in docs]


def make_store():
    return FirestoreStore() if config.STORE == "firestore" else MemoryStore()


store = make_store()

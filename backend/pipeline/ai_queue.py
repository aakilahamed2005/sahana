"""The AI queue: saved cases wait here until Gemini has read them. Owner: Backend.

- New cases are added the moment they're saved.
- Workers take them one at a time and run process_case in a thread.
- If Gemini is busy, the case waits (20 s, then 40 s, 80 s...) and goes back in the queue.
- After QUEUE_MAX_ATTEMPTS it is marked failed: it stays on the dashboard for a person to read.
- On startup, every case still waiting or half-processed is put back in the queue.

This runs inside the backend process, which is enough for the hackathon.
In production the same design moves to Cloud Tasks or Pub/Sub.
"""
from __future__ import annotations

import asyncio
import logging

import config
from pipeline.run import RetryLater, mark_failed, mark_waiting, process_case
from pipeline.schema import AiStatus
from store.firestore import store

log = logging.getLogger("sahana.queue")

_queue: asyncio.Queue[str] | None = None
_tasks: list[asyncio.Task] = []
_queued: set[str] = set()  # avoid adding the same case twice


def enqueue(case_id: str) -> None:
    """Add a case to the queue. Safe to call from request handlers."""
    if _queue is None or case_id in _queued:
        return
    _queued.add(case_id)
    _queue.put_nowait(case_id)


async def _requeue_after(case_id: str, seconds: float) -> None:
    await asyncio.sleep(seconds)
    enqueue(case_id)


async def _worker(n: int) -> None:
    assert _queue is not None
    while True:
        case_id = await _queue.get()
        _queued.discard(case_id)
        try:
            case = await asyncio.to_thread(process_case, case_id)
            log.info("worker %s: %s read (%s)", n, case_id, case.language)
        except RetryLater as e:
            case = store.get(case_id)
            attempts = case.attempts if case else config.QUEUE_MAX_ATTEMPTS
            if attempts >= config.QUEUE_MAX_ATTEMPTS:
                mark_failed(case_id, f"Gemini stayed busy after {attempts} tries: {e}")
                log.warning("worker %s: %s failed after %s tries", n, case_id, attempts)
            else:
                mark_waiting(case_id, str(e))
                delay = config.QUEUE_RETRY_SECONDS * 2 ** (attempts - 1)
                log.info("worker %s: %s busy, retry in %ss", n, case_id, delay)
                asyncio.create_task(_requeue_after(case_id, delay))
        except Exception as e:  # noqa: BLE001 - a bad message must never stop the worker
            mark_failed(case_id, str(e))
            log.exception("worker %s: %s failed", n, case_id)
        finally:
            _queue.task_done()


async def start() -> None:
    """Start the workers and pick up anything left from before a restart."""
    global _queue
    _queue = asyncio.Queue()
    for case in store.list_by_ai_status(AiStatus.waiting, AiStatus.processing):
        enqueue(case.id)
    for n in range(config.QUEUE_WORKERS):
        _tasks.append(asyncio.create_task(_worker(n + 1)))
    log.info("AI queue started: %s workers, %s cases waiting", config.QUEUE_WORKERS, _queue.qsize())


async def stop() -> None:
    for t in _tasks:
        t.cancel()
    _tasks.clear()


def size() -> int:
    return _queue.qsize() if _queue else 0

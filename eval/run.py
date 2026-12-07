"""Runs all test requests through the pipeline and writes results.csv. Owner: Data + AI."""
from __future__ import annotations

import argparse
import csv
import sys
import time
from pathlib import Path
from typing import Any, Optional

import requests

EVAL_DIR = Path(__file__).resolve().parent
ROOT_DIR = EVAL_DIR.parent
DATASET_DIR = EVAL_DIR / "dataset"
DEFAULT_LABELS = EVAL_DIR / "labels.csv"
DEFAULT_OUT = EVAL_DIR / "results.csv"

if str(EVAL_DIR) not in sys.path:
    sys.path.insert(0, str(EVAL_DIR))

import metrics  # noqa: E402

RESULT_FIELDS = [
    "id",
    "type",
    "gold_language",
    "pred_language",
    "ai_status",
    "field_accuracy",
    "fields_matched",
    "fields_total",
    "geo_error_km",
    "within_1km",
    "gold_household_id",
    "pred_cluster_id",
    "gold_priority",
    "pred_priority",
    "pred_priority_score",
    "elapsed_s",
    "error",
]

TYPE_SUBDIR = {
    "text": "text",
    "voice": "voice",
    "audio": "voice",
    "photo": "photos",
    "image": "photos",
}


def resolve_dataset_file(file_ref: str, case_type: str) -> Optional[Path]:
    """Locate a dataset file relative to eval/dataset/, its type subfolder, or eval/."""
    raw = (file_ref or "").strip()
    if not raw:
        return None
    candidates = [DATASET_DIR / raw]
    subdir = TYPE_SUBDIR.get((case_type or "").strip().lower())
    if subdir:
        candidates.append(DATASET_DIR / subdir / raw)
    candidates.extend([EVAL_DIR / raw, ROOT_DIR / raw])
    for cand in candidates:
        if cand.is_file():
            return cand
    return None


def wait_for_ai(api_base: str, case_id: str, timeout_s: float = 240.0) -> Optional[dict[str, Any]]:
    """Poll GET /api/cases/{case_id} until ai_status is done or failed."""
    deadline = time.time() + timeout_s
    url = f"{api_base.rstrip('/')}/api/cases/{case_id}"
    while time.time() < deadline:
        r = requests.get(url, timeout=10)
        if r.ok:
            data = r.json()
            if data.get("ai_status") in ("done", "failed"):
                return data
        time.sleep(1.5)
    return None


def submit_benchmark_case(
    api_base: str,
    row: dict[str, Any],
    timeout_s: float = 240.0,
) -> tuple[Optional[dict[str, Any]], float, str]:
    """Send one labels.csv row to POST /api/messages and poll until AI processing finishes."""
    case_type = (row.get("type") or "").strip().lower()
    file_ref = (row.get("file") or "").strip()
    path = resolve_dataset_file(file_ref, case_type)
    if path is None:
        return None, 0.0, f"missing dataset file: {file_ref!r}"

    endpoint = f"{api_base.rstrip('/')}/api/messages"
    start = time.time()
    try:
        if case_type == "text" or path.suffix.lower() == ".txt":
            text = path.read_text(encoding="utf-8").strip()
            resp = requests.post(endpoint, data={"text": text, "source": "web"}, timeout=60)
        else:
            with path.open("rb") as fh:
                resp = requests.post(
                    endpoint,
                    files={"file": (path.name, fh)},
                    data={"source": "web"},
                    timeout=60,
                )
        if not resp.ok:
            return None, time.time() - start, f"HTTP {resp.status_code}: {resp.text[:200]}"

        case_id = resp.json()["id"]
        result = wait_for_ai(api_base, case_id, timeout_s=timeout_s)
        elapsed = time.time() - start
        if result is None:
            return None, elapsed, f"timed out waiting for AI after {timeout_s:.0f}s"
        return result, elapsed, ""
    except requests.RequestException as exc:
        return None, time.time() - start, str(exc)


def load_labels(labels_path: Path) -> list[dict[str, Any]]:
    with labels_path.open("r", encoding="utf-8-sig", newline="") as fh:
        return list(csv.DictReader(fh))


def write_results(out_path: Path, records: list[dict[str, Any]]) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with out_path.open("w", encoding="utf-8-sig", newline="") as fh:
        writer = csv.DictWriter(fh, fieldnames=RESULT_FIELDS)
        writer.writeheader()
        for rec in records:
            writer.writerow({k: rec.get(k) for k in RESULT_FIELDS})


def run_eval(
    api_base: str = "http://localhost:8000",
    labels_path: Path = DEFAULT_LABELS,
    out_path: Path = DEFAULT_OUT,
    limit: Optional[int] = None,
    timeout_s: float = 240.0,
) -> dict[str, Any]:
    """Run all benchmark cases in labels.csv against the backend and write results.csv."""
    rows = load_labels(labels_path)
    if limit is not None:
        rows = rows[:limit]

    if not rows:
        write_results(out_path, [])
        summary = metrics.summarize([])
        print(f"No benchmark cases found in {labels_path}. Wrote empty {out_path}.")
        print(metrics.format_summary_table(summary))
        return summary

    try:
        health = requests.get(f"{api_base.rstrip('/')}/health", timeout=5)
        health.raise_for_status()
    except requests.RequestException as exc:
        raise SystemExit(
            f"Backend is not reachable at {api_base} ({exc}). Start it with: uvicorn main:app --reload --port 8000"
        ) from exc

    records: list[dict[str, Any]] = []
    for row in rows:
        pred, elapsed, err = submit_benchmark_case(api_base, row, timeout_s=timeout_s)
        if err and pred is None:
            pred = {"ai_status": "error", "ai_error": err}
        scored = metrics.evaluate_case(row, pred, elapsed)
        if err and not scored.get("error"):
            scored["error"] = err
        records.append(scored)

        geo_str = f"{scored['geo_error_km']}km" if scored["geo_error_km"] is not None else "-"
        print(
            f"{scored['id']:16} {scored['ai_status']:7} "
            f"acc={scored['field_accuracy']:.2f} geo={geo_str:>7} "
            f"cl={scored['pred_cluster_id'] or '-':12} p={scored['pred_priority']} "
            f"({scored['elapsed_s']:.1f}s)"
        )

    write_results(out_path, records)
    summary = metrics.summarize(records)
    print("\n" + metrics.format_summary_table(summary))
    print(f"\nResults written to {out_path}")
    return summary


def main() -> None:
    parser = argparse.ArgumentParser(description="Run Sahana benchmark evaluation against running API.")
    parser.add_argument("--api", default="http://localhost:8000", help="Backend base URL")
    parser.add_argument("--labels", type=Path, default=DEFAULT_LABELS, help="Path to labels.csv")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT, help="Path to write results.csv")
    parser.add_argument("--limit", type=int, default=None, help="Run only the first N rows")
    parser.add_argument("--timeout", type=float, default=240.0, help="Per-case polling timeout (seconds)")
    args = parser.parse_args()
    run_eval(
        api_base=args.api,
        labels_path=args.labels,
        out_path=args.out,
        limit=args.limit,
        timeout_s=args.timeout,
    )


if __name__ == "__main__":
    main()

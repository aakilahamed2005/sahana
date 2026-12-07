"""Field accuracy per language, location within 1 km, merge F1, critical recall@10, time per request."""
from __future__ import annotations

import math
import statistics
from typing import Any, Optional


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Great-circle distance in kilometres between two WGS84 coordinates."""
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def parse_semicolon_list(raw: Optional[str]) -> list[str]:
    """Parse semicolon-separated label values (or comma fallback) into sorted lowercase tokens."""
    if not raw:
        return []
    sep = ";" if ";" in raw else ","
    items = [part.strip().lower() for part in raw.split(sep) if part.strip()]
    return sorted(dict.fromkeys(items))


def _parse_int(raw: Optional[str]) -> Optional[int]:
    if raw is None or not str(raw).strip():
        return None
    return int(float(str(raw).strip()))


def _parse_float(raw: Optional[str]) -> Optional[float]:
    if raw is None or not str(raw).strip():
        return None
    return float(str(raw).strip())


def _medical_match(gold_items: list[str], pred_items: list[str]) -> bool:
    if not gold_items:
        return not pred_items
    if not pred_items:
        return False
    pred_lower = [p.strip().lower() for p in pred_items if p and p.strip()]
    return all(any(g in p or p in g for p in pred_lower) for g in gold_items)


def evaluate_case(gold: dict[str, Any], pred: Optional[dict[str, Any]], elapsed_s: float) -> dict[str, Any]:
    """Score one predicted Case dict against a row from eval/labels.csv."""
    case_id = str(gold.get("id", "")).strip()
    gold_lang = (gold.get("language") or "").strip().lower() or None
    gold_people = _parse_int(gold.get("people_count"))
    gold_vuln = parse_semicolon_list(gold.get("vulnerable"))
    gold_meds = parse_semicolon_list(gold.get("medical_needs"))
    gold_needs = parse_semicolon_list(gold.get("needs"))
    gold_hazards = parse_semicolon_list(gold.get("hazards"))
    gold_lat = _parse_float(gold.get("lat"))
    gold_lng = _parse_float(gold.get("lng"))
    gold_household = (gold.get("household_id") or "").strip() or None
    gold_priority = _parse_int(gold.get("priority"))

    if pred is None or pred.get("ai_status") != "done":
        return {
            "id": case_id,
            "type": (gold.get("type") or "").strip(),
            "gold_language": gold_lang or "",
            "pred_language": (pred or {}).get("language") or "",
            "ai_status": (pred or {}).get("ai_status") or "error",
            "field_accuracy": 0.0,
            "fields_matched": 0,
            "fields_total": 6,
            "geo_error_km": None,
            "within_1km": False if (gold_lat is not None and gold_lng is not None) else None,
            "gold_household_id": gold_household or "",
            "pred_cluster_id": (pred or {}).get("cluster_id") or "",
            "gold_priority": gold_priority,
            "pred_priority": (pred or {}).get("priority"),
            "pred_priority_score": (pred or {}).get("priority_score", 0.0),
            "elapsed_s": round(elapsed_s, 2),
            "error": (pred or {}).get("ai_error") or "failed_or_timeout",
        }

    checks: list[bool] = []
    if gold_lang is not None:
        checks.append((pred.get("language") or "").strip().lower() == gold_lang)
    checks.append(pred.get("people_count") == gold_people)
    checks.append(sorted(dict.fromkeys(str(v).lower() for v in (pred.get("vulnerable") or []))) == gold_vuln)
    checks.append(_medical_match(gold_meds, list(pred.get("medical_needs") or [])))
    checks.append(sorted(dict.fromkeys(str(n).lower() for n in (pred.get("needs") or []))) == gold_needs)
    checks.append(sorted(dict.fromkeys(str(h).lower() for h in (pred.get("hazards") or []))) == gold_hazards)

    fields_matched = sum(1 for c in checks if c)
    fields_total = len(checks)
    field_accuracy = round(fields_matched / fields_total, 4) if fields_total else 0.0

    geo_error_km: Optional[float] = None
    within_1km: Optional[bool] = None
    if gold_lat is not None and gold_lng is not None:
        pred_lat = pred.get("lat")
        pred_lng = pred.get("lng")
        if pred_lat is not None and pred_lng is not None:
            geo_error_km = round(haversine_km(gold_lat, gold_lng, float(pred_lat), float(pred_lng)), 3)
            within_1km = geo_error_km <= 1.0
        else:
            within_1km = False

    return {
        "id": case_id,
        "type": (gold.get("type") or "").strip(),
        "gold_language": gold_lang or "",
        "pred_language": pred.get("language") or "",
        "ai_status": pred.get("ai_status"),
        "field_accuracy": field_accuracy,
        "fields_matched": fields_matched,
        "fields_total": fields_total,
        "geo_error_km": geo_error_km,
        "within_1km": within_1km,
        "gold_household_id": gold_household or "",
        "pred_cluster_id": pred.get("cluster_id") or "",
        "gold_priority": gold_priority,
        "pred_priority": pred.get("priority"),
        "pred_priority_score": pred.get("priority_score", 0.0),
        "elapsed_s": round(elapsed_s, 2),
        "error": "",
    }


def compute_merge_f1(records: list[dict[str, Any]]) -> dict[str, Any]:
    """Compute pairwise duplicate-merge Precision, Recall, and F1 against gold household_id."""
    if len(records) < 2:
        return {"precision": None, "recall": None, "f1": None, "tp": 0, "fp": 0, "fn": 0}

    gold_labels = [
        (r.get("gold_household_id") or "").strip() or f"__gold_unique_{i}"
        for i, r in enumerate(records)
    ]
    pred_labels = [
        (r.get("pred_cluster_id") or "").strip() or f"__pred_unique_{i}"
        for i, r in enumerate(records)
    ]

    tp = fp = fn = 0
    n = len(records)
    for i in range(n):
        for j in range(i + 1, n):
            same_gold = gold_labels[i] == gold_labels[j]
            same_pred = pred_labels[i] == pred_labels[j]
            if same_gold and same_pred:
                tp += 1
            elif not same_gold and same_pred:
                fp += 1
            elif same_gold and not same_pred:
                fn += 1

    if tp == 0 and fp == 0 and fn == 0:
        return {"precision": None, "recall": None, "f1": None, "tp": 0, "fp": 0, "fn": 0}

    precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
    recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    f1 = (2 * precision * recall / (precision + recall)) if (precision + recall) > 0 else 0.0
    return {
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "f1": round(f1, 4),
        "tp": tp,
        "fp": fp,
        "fn": fn,
    }


def compute_critical_recall_at_10(records: list[dict[str, Any]]) -> Optional[float]:
    """Compute recall of gold priority==1 cases in the top 10 ranked predictions."""
    critical_total = sum(1 for r in records if r.get("gold_priority") == 1)
    if critical_total == 0:
        return None

    ranked = sorted(
        records,
        key=lambda r: (
            r.get("pred_priority") if r.get("pred_priority") is not None else 5,
            -(r.get("pred_priority_score") or 0.0),
        ),
    )
    top_10 = ranked[:10]
    hits = sum(1 for r in top_10 if r.get("gold_priority") == 1)
    denom = min(10, critical_total)
    return round(hits / denom, 4)


def summarize(records: list[dict[str, Any]]) -> dict[str, Any]:
    """Aggregate benchmark metrics across all evaluated records."""
    total = len(records)
    succeeded = sum(1 for r in records if r.get("ai_status") == "done")
    failed = total - succeeded

    overall_acc = (
        round(sum(r["field_accuracy"] for r in records) / total, 4) if total else None
    )

    by_lang: dict[str, Optional[float]] = {}
    for lang in ("si", "ta", "en", "mixed"):
        group = [r for r in records if r.get("gold_language") == lang]
        by_lang[lang] = (
            round(sum(r["field_accuracy"] for r in group) / len(group), 4) if group else None
        )
    mixed_en = [r for r in records if r.get("gold_language") in ("en", "mixed")]
    by_lang["mixed_en"] = (
        round(sum(r["field_accuracy"] for r in mixed_en) / len(mixed_en), 4) if mixed_en else None
    )

    geo_checked = [r for r in records if r.get("within_1km") is not None]
    within_1km = (
        round(sum(1 for r in geo_checked if r["within_1km"]) / len(geo_checked), 4)
        if geo_checked
        else None
    )
    geo_errors = [r["geo_error_km"] for r in records if r.get("geo_error_km") is not None]
    mean_geo_km = round(statistics.mean(geo_errors), 3) if geo_errors else None
    median_geo_km = round(statistics.median(geo_errors), 3) if geo_errors else None

    merge_stats = compute_merge_f1(records)
    critical_recall_10 = compute_critical_recall_at_10(records)

    times = [r["elapsed_s"] for r in records if r.get("elapsed_s") is not None]
    mean_time_s = round(statistics.mean(times), 2) if times else None
    median_time_s = round(statistics.median(times), 2) if times else None

    return {
        "total": total,
        "succeeded": succeeded,
        "failed": failed,
        "field_accuracy_overall": overall_acc,
        "field_accuracy_by_language": by_lang,
        "location_within_1km": within_1km,
        "geo_evaluated": len(geo_checked),
        "mean_geo_error_km": mean_geo_km,
        "median_geo_error_km": median_geo_km,
        "merge": merge_stats,
        "critical_recall_at_10": critical_recall_10,
        "mean_time_s": mean_time_s,
        "median_time_s": median_time_s,
    }


def _fmt_pct(val: Optional[float]) -> str:
    return f"{val * 100:.1f}%" if val is not None else "N/A"


def format_summary_table(summary: dict[str, Any]) -> str:
    """Format benchmark summary metrics as a readable CLI table."""
    lang = summary["field_accuracy_by_language"]
    merge = summary["merge"]
    rows = [
        ("Cases evaluated (ok / total)", f"{summary['succeeded']} / {summary['total']}"),
        ("Field accuracy — overall", _fmt_pct(summary["field_accuracy_overall"])),
        ("Field accuracy — Sinhala (si)", _fmt_pct(lang.get("si"))),
        ("Field accuracy — Tamil (ta)", _fmt_pct(lang.get("ta"))),
        ("Field accuracy — mixed / English", _fmt_pct(lang.get("mixed_en"))),
        (
            "Location within 1 km",
            f"{_fmt_pct(summary['location_within_1km'])} (n={summary['geo_evaluated']})",
        ),
        (
            "Geolocation error (mean / median)",
            (
                f"{summary['mean_geo_error_km']} km / {summary['median_geo_error_km']} km"
                if summary["mean_geo_error_km"] is not None
                else "N/A"
            ),
        ),
        (
            "Duplicate merge F1 (P / R)",
            (
                f"{merge['f1']:.3f} ({merge['precision']:.3f} / {merge['recall']:.3f})"
                if merge["f1"] is not None
                else "N/A"
            ),
        ),
        ("Critical cases in top 10", _fmt_pct(summary["critical_recall_at_10"])),
        (
            "Time per request (mean / median)",
            (
                f"{summary['mean_time_s']}s / {summary['median_time_s']}s"
                if summary["mean_time_s"] is not None
                else "N/A"
            ),
        ),
    ]
    width = max(len(label) for label, _ in rows) + 2
    border = "+" + "-" * (width + 2) + "+" + "-" * 26 + "+"
    lines = [border, f"| {'Metric':<{width}} | {'Result':<24} |", border]
    for label, value in rows:
        lines.append(f"| {label:<{width}} | {value:<24} |")
    lines.append(border)
    return "\n".join(lines)

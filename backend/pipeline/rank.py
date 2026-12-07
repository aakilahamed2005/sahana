"""Step 5: priority score and reasons from extracted facts (rubric). Owner: Backend."""
from __future__ import annotations

from pipeline.schema import Case, Hazard, Need, Vulnerable

_HAZARD_WEIGHTS: dict[Hazard, tuple[float, str]] = {
    Hazard.on_roof: (0.35, "On roof"),
    Hazard.trapped: (0.32, "Trapped"),
    Hazard.landslide_risk: (0.25, "Landslide risk"),
    Hazard.water_rising: (0.18, "Water rising"),
    Hazard.no_power: (0.04, "No power"),
}

_DEPTH_WEIGHTS: dict[str, tuple[float, str]] = {
    "roof": (0.30, "Roof-level water"),
    "chest": (0.24, "Chest-deep water"),
    "waist": (0.15, "Waist-deep water"),
    "knee": (0.08, "Knee-deep water"),
    "ankle": (0.03, "Ankle-deep water"),
}

_VULNERABLE_WEIGHTS: dict[Vulnerable, tuple[float, str]] = {
    Vulnerable.infant: (0.16, "Infant"),
    Vulnerable.pregnant: (0.15, "Pregnant"),
    Vulnerable.disabled: (0.14, "Disabled"),
    Vulnerable.elderly: (0.12, "Elderly"),
    Vulnerable.child: (0.10, "Children"),
}

_NEED_WEIGHTS: dict[Need, tuple[float, str]] = {
    Need.rescue: (0.15, "Needs rescue"),
    Need.medicine: (0.10, "Needs medicine"),
    Need.water: (0.05, "Needs water"),
    Need.food: (0.04, "Needs food"),
    Need.shelter: (0.04, "Needs shelter"),
}


def _score_and_reasons(case: Case) -> tuple[float, list[str]]:
    """Compute a deterministic urgency score in [0.0, 1.0] and ordered reason chips."""
    drivers: list[tuple[float, str]] = []

    for hazard in dict.fromkeys(case.hazards):
        if hazard in _HAZARD_WEIGHTS:
            drivers.append(_HAZARD_WEIGHTS[hazard])

    depth = (case.water_depth or "").strip().lower()
    if depth in _DEPTH_WEIGHTS:
        drivers.append(_DEPTH_WEIGHTS[depth])

    has_medical = bool(case.medical_needs)
    if has_medical:
        first_med = case.medical_needs[0].strip()
        label = first_med[:28].capitalize() if len(first_med) <= 28 else "Medical need"
        drivers.append((0.22, label or "Medical need"))

    for vuln in dict.fromkeys(case.vulnerable):
        if vuln in _VULNERABLE_WEIGHTS:
            drivers.append(_VULNERABLE_WEIGHTS[vuln])

    for need in dict.fromkeys(case.needs):
        if need == Need.medicine and has_medical:
            continue
        if need in _NEED_WEIGHTS:
            drivers.append(_NEED_WEIGHTS[need])

    if case.people_count is not None:
        if case.people_count >= 5:
            drivers.append((0.08, f"{case.people_count} people"))
        elif case.people_count >= 2:
            drivers.append((0.04, f"{case.people_count} people"))

    if case.merged_count > 1:
        bonus = min(0.08, 0.03 * (case.merged_count - 1))
        drivers.append((bonus, f"{case.merged_count} reports merged"))

    score = round(min(1.0, sum(weight for weight, _ in drivers)), 2)
    ordered = sorted(drivers, key=lambda item: item[0], reverse=True)
    reasons = [label for _, label in ordered[:5]]
    return score, reasons


def _score_to_priority(score: float) -> int:
    """Map [0.0, 1.0] urgency score to priority tier 1 (Critical) .. 5 (Info)."""
    if score >= 0.80:
        return 1
    if score >= 0.55:
        return 2
    if score >= 0.30:
        return 3
    if score >= 0.12:
        return 4
    return 5


def rank(case: Case) -> Case:
    """Compute priority_score, priority, and human-readable reason chips in Python code."""
    score, reasons = _score_and_reasons(case)
    case.priority_score = score
    case.priority = _score_to_priority(score)
    case.reasons = reasons
    return case

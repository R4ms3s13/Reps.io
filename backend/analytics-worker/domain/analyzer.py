import numpy as np
from domain.calculator import calculate_volume, PUSH_KEYWORDS, PULL_KEYWORDS

PLATEAU_SESSIONS = 3   # sessions without 1RM improvement = plateau
OVERLOAD_THRESHOLD = 10.0  # % weekly volume increase that flags injury risk


def detect_plateau(one_rm_map: dict[str, float], recent: list[dict]) -> dict[str, bool]:
    """
    Per exercise: True if current 1RM is not higher than the last PLATEAU_SESSIONS values.
    Only flags plateau when there is enough history.
    """
    result: dict[str, bool] = {}
    for ex, current_1rm in one_rm_map.items():
        history = [
            r.get('analytics', {}).get('estimatedOneRepMax', {}).get(ex)
            for r in recent
            if r.get('analytics', {}).get('estimatedOneRepMax', {}).get(ex) is not None
        ]
        if len(history) >= PLATEAU_SESSIONS:
            result[ex] = all(current_1rm <= h for h in history[:PLATEAU_SESSIONS])
        else:
            result[ex] = False
    return result


def detect_injury_risk(current_volume: float, recent: list[dict]) -> bool:
    """10 % rule: flag when volume jump exceeds threshold vs. last 4 sessions average."""
    volumes = [calculate_volume(r['workout']) for r in recent if r.get('workout')]
    if not volumes:
        return False
    avg = float(np.mean(volumes[:4]))
    if avg == 0:
        return False
    return (current_volume - avg) / avg * 100 > OVERLOAD_THRESHOLD


def analyze_push_pull(workout: list[dict], recent: list[dict]) -> float | None:
    """
    Push/pull volume ratio across the current session + last 3.
    1.0 = perfectly balanced. > 1.5 = push-heavy. < 0.67 = pull-heavy.
    Returns None when either category has zero volume (can't be measured).
    """
    all_sessions = [workout] + [r['workout'] for r in recent[:3] if r.get('workout')]
    push_vol = pull_vol = 0.0

    for session in all_sessions:
        for s in session:
            ex_lower = s['exercise'].lower()
            vol = s['sets'] * s['reps'] * s['weight']
            if any(kw in ex_lower for kw in PUSH_KEYWORDS):
                push_vol += vol
            elif any(kw in ex_lower for kw in PULL_KEYWORDS):
                pull_vol += vol

    if pull_vol == 0 or push_vol == 0:
        return None
    return round(push_vol / pull_vol, 2)

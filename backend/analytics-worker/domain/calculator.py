import numpy as np

# Exercise classification for Wilks (SBD) and push/pull ratio
_SBD = {
    'squat':     {'squat', 'back squat', 'front squat', 'low bar', 'high bar'},
    'bench':     {'bench', 'bench press', 'flat bench', 'close grip bench'},
    'deadlift':  {'deadlift', 'conventional', 'sumo', 'sumo deadlift', 'rdl'},
}

PUSH_KEYWORDS = {'bench', 'press', 'push', 'dip', 'fly', 'chest', 'shoulder', 'tricep', 'squat', 'lunge', 'leg press', 'hack'}
PULL_KEYWORDS = {'row', 'pull', 'deadlift', 'curl', 'lat', 'chin', 'back', 'hamstring', 'romanian', 'rdl', 'shrug', 'face pull'}

# Wilks coefficients  [a, b, c, d, e, f]
_WILKS = {
    'M': [-216.0475144, 16.2606339, -0.002388645, -0.00113732,  7.01863e-06, -1.291e-08],
    'F': [ 594.31747776, -27.23842536,  0.82112227, -0.00930734,  4.731582e-05, -9.054e-08],
}


def epley_1rm(weight: float, reps: int) -> float:
    """Epley formula. Returns weight when reps == 1."""
    if reps == 1:
        return weight
    return round(weight * (1 + reps / 30), 2)


def calculate_1rm_all(workout: list[dict]) -> dict[str, float]:
    """Best estimated 1RM per exercise (max across all sets)."""
    best: dict[str, float] = {}
    for s in workout:
        ex = s['exercise']
        est = epley_1rm(s['weight'], s['reps'])
        if ex not in best or est > best[ex]:
            best[ex] = est
    return best


def calculate_volume(workout: list[dict]) -> float:
    return sum(s['sets'] * s['reps'] * s['weight'] for s in workout)


def calculate_volume_change(current: float, recent: list[dict]) -> float:
    """% change vs. average of last 4 sessions."""
    volumes = [calculate_volume(r['workout']) for r in recent if r.get('workout')]
    if not volumes:
        return 0.0
    avg = float(np.mean(volumes[:4]))
    if avg == 0:
        return 0.0
    return round((current - avg) / avg * 100, 1)


def calculate_wilks(body_weight: float, one_rm_map: dict[str, float], gender: str = 'M') -> float | None:
    """
    Returns Wilks score if Squat, Bench and Deadlift are all present.
    Requires proper SBD total for a meaningful score.
    """
    total = 0.0
    found: set[str] = set()

    for sbd_key, keywords in _SBD.items():
        for ex_name, ex_1rm in one_rm_map.items():
            if any(kw in ex_name.lower() for kw in keywords):
                total += ex_1rm
                found.add(sbd_key)
                break

    if len(found) < 3:
        return None

    g = gender.upper() if gender.upper() in _WILKS else 'M'
    coeffs = _WILKS[g]
    bw = body_weight
    denom = sum(c * (bw ** i) for i, c in enumerate(coeffs))
    if denom == 0:
        return None
    return round(total * (500 / denom), 2)


def compute_milestones(one_rm_map: dict[str, float], recent: list[dict]) -> list[str]:
    """New personal records compared to all previous sessions."""
    milestones: list[str] = []
    for ex, current_1rm in one_rm_map.items():
        prev_best = max(
            (r.get('analytics', {}).get('estimatedOneRepMax', {}).get(ex, 0) for r in recent),
            default=0,
        )
        if prev_best > 0 and current_1rm > prev_best:
            milestones.append(f"New {ex} PR: {current_1rm} kg (anterior: {prev_best} kg)")
    return milestones

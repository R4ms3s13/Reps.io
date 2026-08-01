"""
Double-progression model:
  1. First push reps up to the top of a target range (e.g. 8).
  2. Once the top is hit, add weight and reset reps to the bottom (e.g. 5).
"""

LOWER_KEYWORDS = {'squat', 'deadlift', 'lunge', 'leg', 'calf', 'hamstring', 'hip', 'rdl', 'romanian', 'glute'}

UPPER_INCREMENT = 2.5   # kg
LOWER_INCREMENT = 5.0   # kg
REP_CEILING     = 8     # add weight after reaching this rep count


def _increment(exercise: str) -> float:
    ex = exercise.lower()
    return LOWER_INCREMENT if any(kw in ex for kw in LOWER_KEYWORDS) else UPPER_INCREMENT


def recommend_next_session(
    workout: list[dict],
    recent: list[dict],
    one_rm_map: dict[str, float],
) -> dict[str, str]:
    """Returns a per-exercise recommendation string."""
    recs: dict[str, str] = {}

    for s in workout:
        ex      = s['exercise']
        weight  = s['weight']
        reps    = s['reps']
        sets    = s['sets']
        step    = _increment(ex)

        if reps < REP_CEILING:
            # Progress through reps first
            recs[ex] = f"{sets}×{reps + 1} @ {weight} kg  (+1 rep)"
        else:
            # Rep ceiling reached → add weight, reset reps to 5
            next_w = weight + step
            recs[ex] = f"{sets}×5 @ {next_w} kg  (+{step} kg)"

    return recs

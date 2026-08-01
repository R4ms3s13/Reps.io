from domain.calculator import (
    calculate_1rm_all,
    calculate_volume,
    calculate_volume_change,
    calculate_wilks,
    compute_milestones,
)
from domain.analyzer import detect_plateau, detect_injury_risk, analyze_push_pull
from domain.recommender import recommend_next_session
from application.ports import CoachingTipProvider


def process_workout(data: dict, coaching_tip_provider: CoachingTipProvider) -> dict:
    """Use case: turn a raw workout_created event into an analytics result.

    `coaching_tip_provider` is injected by the caller (the messaging adapter)
    so this orchestration logic never depends on a concrete AI SDK.
    """
    workout  = data['workout']
    recent   = data.get('recentWorkouts', [])
    bw       = data.get('bodyWeight', 0)
    gender   = data.get('gender', 'M')

    one_rm_map     = calculate_1rm_all(workout)
    current_volume = calculate_volume(workout)
    volume_change  = calculate_volume_change(current_volume, recent)
    wilks          = calculate_wilks(bw, one_rm_map, gender)
    plateau        = detect_plateau(one_rm_map, recent)
    injury_risk    = detect_injury_risk(current_volume, recent)
    push_pull      = analyze_push_pull(workout, recent)
    recommendations = recommend_next_session(workout, recent, one_rm_map)
    milestones     = compute_milestones(one_rm_map, recent)
    coaching_tip   = coaching_tip_provider.generate(data, one_rm_map, plateau, injury_risk)

    return {
        'workoutId':                data['workoutId'],
        'userId':                   data['userId'],
        'estimatedOneRepMax':       one_rm_map,
        'weeklyVolumeChange':       volume_change,
        'wilksScore':               wilks,
        'plateauDetected':          plateau,
        'injuryRiskFlag':           injury_risk,
        'pushPullRatio':            push_pull,
        'progressionRecommendations': recommendations,
        'achievedMilestones':       milestones,
        'coachingTip':              coaching_tip,
    }

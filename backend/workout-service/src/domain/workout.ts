export class WorkoutSet {
  constructor(
    public readonly exercise: string,
    public readonly sets: number,
    public readonly reps: number,
    public readonly weight: number,
  ) {}
}

export class WorkoutAnalytics {
  constructor(
    public readonly estimatedOneRepMax: Record<string, number>,
    public readonly weeklyVolumeChange: number,
    public readonly wilksScore: number | null,
    public readonly plateauDetected: Record<string, boolean>,
    public readonly injuryRiskFlag: boolean,
    public readonly pushPullRatio: number | null,
    public readonly progressionRecommendations: Record<string, string>,
    public readonly achievedMilestones: string[],
    public readonly coachingTip: string,
  ) {}
}

export class Workout {
  constructor(
    public readonly id: string,
    public readonly userId: string,
    public readonly date: string,
    public readonly bodyWeight: number,
    public readonly workout: WorkoutSet[],
    public readonly analytics?: WorkoutAnalytics,
  ) {}
}

export interface NewWorkout {
  userId: string;
  date: string;
  bodyWeight: number;
  workout: WorkoutSet[];
}

/** Lightweight projection used as LLM/analytics context — not a full Workout. */
export interface RecentWorkoutSummary {
  date: string;
  workout: WorkoutSet[];
  analytics?: { estimatedOneRepMax?: Record<string, number> };
}

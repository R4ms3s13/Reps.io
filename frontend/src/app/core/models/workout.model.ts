export interface WorkoutSet {
  exercise: string;
  sets: number;
  reps: number;
  weight: number;
}

export interface WorkoutAnalytics {
  estimatedOneRepMax:          Record<string, number>;
  weeklyVolumeChange:          number;
  wilksScore:                  number | null;
  plateauDetected:             Record<string, boolean>;
  injuryRiskFlag:              boolean;
  pushPullRatio:               number | null;
  progressionRecommendations:  Record<string, string>;
  achievedMilestones:          string[];
  coachingTip:                 string;
}

export interface Workout {
  _id?: string;
  userId: string;
  date: string;
  bodyWeight: number;
  workout: WorkoutSet[];
  analytics?: WorkoutAnalytics;
  createdAt?: string;
}

export type CreateWorkoutPayload = Omit<Workout, '_id' | 'createdAt' | 'analytics'>;

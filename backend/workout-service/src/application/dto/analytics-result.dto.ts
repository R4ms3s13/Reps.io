export interface AnalyticsResultDto {
  workoutId: string;
  userId: string;
  estimatedOneRepMax: Record<string, number>;
  weeklyVolumeChange: number;
  wilksScore: number | null;
  plateauDetected: Record<string, boolean>;
  injuryRiskFlag: boolean;
  pushPullRatio: number | null;
  progressionRecommendations: Record<string, string>;
  achievedMilestones: string[];
  coachingTip: string;
}

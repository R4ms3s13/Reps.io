import { Inject, Injectable } from '@nestjs/common';
import { WORKOUT_REPOSITORY, WorkoutRepositoryPort } from '../domain/ports/workout-repository.port';
import { WorkoutAnalytics } from '../domain/workout';
import { AnalyticsResultDto } from './dto/analytics-result.dto';

@Injectable()
export class ApplyAnalyticsResultUseCase {
  constructor(@Inject(WORKOUT_REPOSITORY) private readonly workouts: WorkoutRepositoryPort) {}

  execute(result: AnalyticsResultDto): Promise<void> {
    const analytics = new WorkoutAnalytics(
      result.estimatedOneRepMax,
      result.weeklyVolumeChange,
      result.wilksScore,
      result.plateauDetected,
      result.injuryRiskFlag,
      result.pushPullRatio,
      result.progressionRecommendations,
      result.achievedMilestones,
      result.coachingTip,
    );
    return this.workouts.applyAnalytics(result.workoutId, analytics);
  }
}

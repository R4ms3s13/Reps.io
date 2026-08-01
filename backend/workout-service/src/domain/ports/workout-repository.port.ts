import { NewWorkout, RecentWorkoutSummary, Workout, WorkoutAnalytics } from '../workout';

export const WORKOUT_REPOSITORY = Symbol('WORKOUT_REPOSITORY');

export interface WorkoutRepositoryPort {
  create(workout: NewWorkout): Promise<Workout>;
  findByUser(userId: string): Promise<Workout[]>;
  findRecentByUser(userId: string, excludeId: string, limit: number): Promise<RecentWorkoutSummary[]>;
  applyAnalytics(workoutId: string, analytics: WorkoutAnalytics): Promise<void>;
}

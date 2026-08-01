import { RecentWorkoutSummary, WorkoutSet } from '../workout';

export const WORKOUT_EVENT_PUBLISHER = Symbol('WORKOUT_EVENT_PUBLISHER');

export interface WorkoutCreatedEvent {
  workoutId: string;
  userId: string;
  date: string;
  bodyWeight: number;
  workout: WorkoutSet[];
  recentWorkouts: RecentWorkoutSummary[];
}

/** Driven port for publishing domain events onto the message broker. */
export interface WorkoutEventPublisherPort {
  publishWorkoutCreated(event: WorkoutCreatedEvent): void;
}

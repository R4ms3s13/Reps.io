import { Inject, Injectable } from '@nestjs/common';
import { WORKOUT_REPOSITORY, WorkoutRepositoryPort } from '../domain/ports/workout-repository.port';
import { Workout } from '../domain/workout';

@Injectable()
export class GetUserWorkoutsUseCase {
  constructor(@Inject(WORKOUT_REPOSITORY) private readonly workouts: WorkoutRepositoryPort) {}

  execute(userId: string): Promise<Workout[]> {
    return this.workouts.findByUser(userId);
  }
}

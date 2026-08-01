import { Inject, Injectable } from '@nestjs/common';
import { WORKOUT_REPOSITORY, WorkoutRepositoryPort } from '../domain/ports/workout-repository.port';
import { WORKOUT_EVENT_PUBLISHER, WorkoutEventPublisherPort } from '../domain/ports/workout-event-publisher.port';
import { Workout } from '../domain/workout';
import { CreateWorkoutDto } from './dto/create-workout.dto';

const RECENT_WORKOUTS_LIMIT = 8;

@Injectable()
export class CreateWorkoutUseCase {
  constructor(
    @Inject(WORKOUT_REPOSITORY) private readonly workouts: WorkoutRepositoryPort,
    @Inject(WORKOUT_EVENT_PUBLISHER) private readonly publisher: WorkoutEventPublisherPort,
  ) {}

  async execute(dto: CreateWorkoutDto): Promise<Workout> {
    const saved = await this.workouts.create(dto);

    const recentWorkouts = await this.workouts.findRecentByUser(
      dto.userId,
      saved.id,
      RECENT_WORKOUTS_LIMIT,
    );

    this.publisher.publishWorkoutCreated({
      workoutId: saved.id,
      userId: dto.userId,
      date: dto.date,
      bodyWeight: dto.bodyWeight,
      workout: dto.workout,
      recentWorkouts,
    });

    return saved;
  }
}

import { Inject, Injectable } from '@nestjs/common';
import { EXERCISE_REPOSITORY, ExerciseRepositoryPort } from '../domain/ports/exercise-repository.port';
import { CACHE_STORE, CacheStorePort } from '../domain/ports/cache.port';
import { Exercise } from '../domain/exercise';

// The exercise catalog is near-static reference data (seeded once, rarely
// edited) read on every workout-form load — the highest-value cache target
// in this service. 1h TTL is generous on purpose; ExerciseSeeder invalidates
// on write anyway, so staleness is bounded by actual data changes, not TTL.
const EXERCISES_CACHE_TTL_SECONDS = 3600;

export function exercisesCacheKey(group?: string): string {
  return `exercises:${group ?? 'all'}`;
}

@Injectable()
export class ListExercisesUseCase {
  constructor(
    @Inject(EXERCISE_REPOSITORY) private readonly exercises: ExerciseRepositoryPort,
    @Inject(CACHE_STORE) private readonly cache: CacheStorePort,
  ) {}

  async execute(group?: string): Promise<Exercise[]> {
    const key = exercisesCacheKey(group);
    const cached = await this.cache.get<Exercise[]>(key);
    if (cached) return cached;

    const result = await this.exercises.findAll(group);
    await this.cache.set(key, result, EXERCISES_CACHE_TTL_SECONDS);
    return result;
  }
}

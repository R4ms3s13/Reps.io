import { Exercise } from '../exercise';

export const EXERCISE_REPOSITORY = Symbol('EXERCISE_REPOSITORY');

export interface NewExercise {
  name: string;
  muscleGroup: string;
}

export interface ExerciseRepositoryPort {
  findAll(group?: string): Promise<Exercise[]>;
  seedIfEmpty(seed: NewExercise[]): Promise<void>;
}

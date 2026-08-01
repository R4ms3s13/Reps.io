import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { EXERCISE_REPOSITORY, ExerciseRepositoryPort } from '../../domain/ports/exercise-repository.port';
import { CACHE_STORE, CacheStorePort } from '../../domain/ports/cache.port';
import { exercisesCacheKey } from '../../application/list-exercises.use-case';

const SEED = [
  { name: 'Bench Press',                          muscleGroup: 'pecho'   },
  { name: 'Bench Press Inclinado',                muscleGroup: 'pecho'   },
  { name: 'Bench Press Inclinado con Mancuernas', muscleGroup: 'pecho'   },
  { name: 'Bench Press con Mancuernas',           muscleGroup: 'pecho'   },
  { name: 'Sentadilla',                           muscleGroup: 'pierna'  },
  { name: 'Búlgaras',                             muscleGroup: 'pierna'  },
  { name: 'Prensa de Pierna',                     muscleGroup: 'pierna'  },
  { name: 'Curl de Femoral',                      muscleGroup: 'pierna'  },
  { name: 'Peso Muerto',                          muscleGroup: 'espalda' },
  { name: 'Dominadas',                            muscleGroup: 'espalda' },
  { name: 'Remo con Barra',                       muscleGroup: 'espalda' },
  { name: 'Jalón al Pecho',                       muscleGroup: 'espalda' },
  { name: 'Press de Hombros Sentado',             muscleGroup: 'hombros' },
  { name: 'Press Militar Estricto',               muscleGroup: 'hombros' },
  { name: 'Elevaciones Laterales',                muscleGroup: 'hombros' },
  { name: 'Elevaciones Frontales',                muscleGroup: 'hombros' },
  { name: 'Curl con Barra',                       muscleGroup: 'biceps'  },
  { name: 'Curl con Mancuernas',                  muscleGroup: 'biceps'  },
  { name: 'Extensión de Tríceps',                 muscleGroup: 'triceps' },
  { name: 'Jalón de Tríceps',                     muscleGroup: 'triceps' },
];

/** Bootstrap-time infrastructure concern — seeds reference data, not a use case. */
@Injectable()
export class ExerciseSeeder implements OnModuleInit {
  constructor(
    @Inject(EXERCISE_REPOSITORY) private readonly exercises: ExerciseRepositoryPort,
    @Inject(CACHE_STORE) private readonly cache: CacheStorePort,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.exercises.seedIfEmpty(SEED);
    await this.cache.del(exercisesCacheKey());
  }
}

import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { MongooseModule } from '@nestjs/mongoose';
import { PassportModule } from '@nestjs/passport';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';

import { WORKOUT_REPOSITORY } from './domain/ports/workout-repository.port';
import { EXERCISE_REPOSITORY } from './domain/ports/exercise-repository.port';
import { WORKOUT_EVENT_PUBLISHER } from './domain/ports/workout-event-publisher.port';
import { CACHE_STORE } from './domain/ports/cache.port';

import { CreateWorkoutUseCase } from './application/create-workout.use-case';
import { GetUserWorkoutsUseCase } from './application/get-user-workouts.use-case';
import { ListExercisesUseCase } from './application/list-exercises.use-case';
import { ApplyAnalyticsResultUseCase } from './application/apply-analytics-result.use-case';

import { Workout, WorkoutSchema } from './infrastructure/persistence/workout.schema';
import { Exercise, ExerciseSchema } from './infrastructure/persistence/exercise.schema';
import { MongooseWorkoutRepository } from './infrastructure/persistence/mongoose-workout.repository';
import { MongooseExerciseRepository } from './infrastructure/persistence/mongoose-exercise.repository';
import { ExerciseSeeder } from './infrastructure/persistence/exercise-seeder';
import {
  RABBITMQ_CLIENT,
  RabbitMqWorkoutEventPublisher,
} from './infrastructure/messaging/rabbitmq-workout-event-publisher';
import { AnalyticsResultConsumer } from './infrastructure/messaging/analytics-result.consumer';
import { JwtStrategy } from './infrastructure/security/jwt.strategy';
import { RedisCacheStore } from './infrastructure/cache/redis-cache.store';
import { WorkoutsController } from './infrastructure/http/workouts.controller';
import { ExercisesController } from './infrastructure/http/exercises.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Workout.name, schema: WorkoutSchema },
      { name: Exercise.name, schema: ExerciseSchema },
    ]),
    PassportModule,
    ClientsModule.registerAsync([
      {
        name: RABBITMQ_CLIENT,
        inject: [ConfigService],
        useFactory: (config: ConfigService) => ({
          transport: Transport.RMQ,
          options: {
            urls: [config.get<string>('RABBITMQ_URL', 'amqp://guest:guest@localhost:5672')],
            queue: 'workout_created_queue',
            queueOptions: { durable: true },
          },
        }),
      },
    ]),
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: 100 }],
    }),
  ],
  controllers: [WorkoutsController, ExercisesController, AnalyticsResultConsumer],
  providers: [
    CreateWorkoutUseCase,
    GetUserWorkoutsUseCase,
    ListExercisesUseCase,
    ApplyAnalyticsResultUseCase,
    ExerciseSeeder,
    JwtStrategy,
    { provide: WORKOUT_REPOSITORY, useClass: MongooseWorkoutRepository },
    { provide: EXERCISE_REPOSITORY, useClass: MongooseExerciseRepository },
    { provide: WORKOUT_EVENT_PUBLISHER, useClass: RabbitMqWorkoutEventPublisher },
    { provide: CACHE_STORE, useClass: RedisCacheStore },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class WorkoutModule {}

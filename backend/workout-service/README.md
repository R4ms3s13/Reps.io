# Reps.io — Workout Service

Hybrid NestJS microservice (HTTP + RabbitMQ consumer). It's the **only service with access to MongoDB**. **Hexagonal (ports & adapters)** architecture.

## Responsibilities

1. Receive and validate workouts from the frontend, verifying the authenticated user only touches their own data.
2. Persist to MongoDB and publish `workout_created` for `analytics-worker` to process.
3. Expose the exercise catalog (auto-seeded on startup if empty).
4. Consume `analytics_completed` and save the result back into the workout document.

## Environment variables

```
PORT=3000
MONGODB_URI=mongodb://localhost:27017/repsio
RABBITMQ_URL=amqp://guest:guest@localhost:5672
JWT_SECRET=change_this_secret_in_production
REDIS_URL=redis://localhost:6379
CORS_ORIGIN=http://localhost:4200
```

> `JWT_SECRET` must be **identical** to `user-service`'s — this service validates tokens, it doesn't issue them. `CORS_ORIGIN` accepts multiple comma-separated origins.

## Commands

```bash
npm run start:dev
npm run build
npm run test
npm run lint
```

## HTTP endpoints (all require JWT)

| Method | Route               | Description                                              |
|--------|---------------------|------------------------------------------------------------|
| POST   | `/workouts`         | Saves a workout (`403` if the body's `userId` ≠ the token's) |
| GET    | `/workouts/:userId` | User's history (`403` if `:userId` ≠ the token's) |
| GET    | `/exercises?group=` | Exercise catalog, optionally filtered by muscle group |

## Hexagonal architecture

```
src/
├── main.ts                                    # Hybrid app: HTTP + RMQ microservice
├── app.module.ts
├── workout.module.ts                          # Wiring: ports → adapters
├── domain/
│   ├── workout.ts                              # Workout, WorkoutSet, WorkoutAnalytics (plain)
│   ├── exercise.ts
│   └── ports/
│       ├── workout-repository.port.ts          # WORKOUT_REPOSITORY
│       ├── exercise-repository.port.ts         # EXERCISE_REPOSITORY
│       ├── workout-event-publisher.port.ts     # WORKOUT_EVENT_PUBLISHER
│       └── cache.port.ts                       # CACHE_STORE
├── application/
│   ├── dto/
│   ├── create-workout.use-case.ts              # Saves + publishes event with recent context
│   ├── get-user-workouts.use-case.ts
│   ├── list-exercises.use-case.ts
│   └── apply-analytics-result.use-case.ts      # Used by the RabbitMQ consumer
└── infrastructure/
    ├── persistence/
    │   ├── workout.schema.ts / exercise.schema.ts   # Mongoose
    │   ├── mongoose-workout.repository.ts
    │   ├── mongoose-exercise.repository.ts
    │   └── exercise-seeder.ts                       # Seeds the catalog on startup
    ├── messaging/
    │   ├── rabbitmq-workout-event-publisher.ts      # Implements WorkoutEventPublisherPort
    │   └── analytics-result.consumer.ts             # @EventPattern('analytics_completed')
    ├── security/
    │   └── jwt.strategy.ts                          # Validates only — never issues tokens
    ├── cache/
    │   └── redis-cache.store.ts                     # Implements CacheStorePort (ioredis)
    └── http/
        ├── workouts.controller.ts                   # Includes the ownership check
        └── exercises.controller.ts
```

**API contract note:** the domain uses `id`, but the HTTP response maps it to `_id` (Mongo-style) at the controller layer, so the frontend isn't broken. See `toResponse()` in `workouts.controller.ts` / `exercises.controller.ts`.

## Hybrid architecture (HTTP + RabbitMQ)

`main.ts` creates a single NestJS app that serves HTTP **and** consumes messages simultaneously:

```typescript
await app.connectMicroservice({
  transport: Transport.RMQ,
  options: { queue: 'analytics_completed_queue', queueOptions: { durable: true }, noAck: false },
});
await app.startAllMicroservices();
await app.listen(3000);
```

The publisher (`workouts_created_queue`) is registered separately in `workout.module.ts` via `ClientsModule.registerAsync`, injected into `RabbitMqWorkoutEventPublisher` under the `RABBITMQ_CLIENT` token.

## Published payload — `workout_created`

```json
{
  "workoutId": "6884f1a2c3...",
  "userId": "uuid-from-postgres",
  "date": "2026-07-23",
  "bodyWeight": 82.5,
  "workout": [{ "exercise": "Squat", "sets": 4, "reps": 5, "weight": 140 }],
  "recentWorkouts": [
    { "date": "2026-07-16", "workout": [...], "analytics": { "estimatedOneRepMax": { "Squat": 160.0 } } }
  ]
}
```

`recentWorkouts` is the user's last 8 sessions (a lightweight projection), so `analytics-worker` can calculate trends without needing its own database.

## Consumed payload — `analytics_completed`

```json
{
  "workoutId": "6884f1a2c3...",
  "userId": "uuid-from-postgres",
  "estimatedOneRepMax": { "Squat": 166.7 },
  "weeklyVolumeChange": 12.5,
  "wilksScore": 312.4,
  "plateauDetected": { "Squat": false },
  "injuryRiskFlag": false,
  "pushPullRatio": 1.2,
  "progressionRecommendations": { "Squat": "4×6 @ 140 kg  (+1 rep)" },
  "achievedMilestones": ["New Squat PR: 166.7 kg"],
  "coachingTip": "..."
}
```

`ApplyAnalyticsResultUseCase` does a `$set` of this whole object onto `Workout.analytics`, identified by `workoutId`.

## Security and resilience

- **`helmet`** in `main.ts` — adds HTTP security headers and strips `X-Powered-By`.
- **Rate limiting** (`@nestjs/throttler`) — 100 req/min per IP on all endpoints.
- **Configurable CORS** via `CORS_ORIGIN` — no longer hardcoded.

## Cache (Redis)

`ListExercisesUseCase` caches the exercise catalog (`exercises:<group|all>`, 1h TTL) — it's the highest-payoff cache in this service: near-static data, read on every load of the workout form. `ExerciseSeeder` invalidates the `exercises:all` key after seeding the catalog for the first time.

`GET /workouts/:userId` is **not** cached on purpose: it would need invalidating from two separate flows (`CreateWorkoutUseCase` and `ApplyAnalyticsResultUseCase`, which arrives asynchronously via RabbitMQ), and the Mongo query is already fast since it's indexed on `userId` — the invalidation cost isn't worth the benefit.

Redis is **shared** infrastructure with `user-service` (same pattern already used with RabbitMQ) — each service prefixes its keys (`workout-service:exercises:...`) so they don't collide. It's never the source of truth: if it goes down, everything keeps working by reading straight from Mongo.

**Port:** `domain/ports/cache.port.ts` (`CacheStorePort`, token `CACHE_STORE`) — implemented by `infrastructure/cache/redis-cache.store.ts`.

## RabbitMQ wrapping protocol (critical)

NestJS `ClientProxy.emit()` wraps messages as `{"pattern": "...", "data": {...}}`. `analytics-worker` (Python) must unwrap on consume and re-wrap on publish with the same format — if the `pattern` doesn't match, this service's `@EventPattern` never fires.

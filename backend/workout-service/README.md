# Reps.io — Workout Service

Microservicio NestJS híbrido (HTTP + consumidor RabbitMQ). Es el **único servicio con acceso a MongoDB**. Arquitectura **hexagonal (ports & adapters)**.

## Responsabilidades

1. Recibir y validar entrenamientos del frontend, verificando que el usuario autenticado solo toque sus propios datos.
2. Persistir en MongoDB y publicar `workout_created` para que `analytics-worker` lo procese.
3. Exponer el catálogo de ejercicios (semillado automáticamente al arrancar si está vacío).
4. Consumir `analytics_completed` y guardar el resultado de vuelta en el documento del workout.

## Variables de entorno

```
PORT=3000
MONGODB_URI=mongodb://localhost:27017/repsio
RABBITMQ_URL=amqp://guest:guest@localhost:5672
JWT_SECRET=change_this_secret_in_production
REDIS_URL=redis://localhost:6379
CORS_ORIGIN=http://localhost:4200
```

> `JWT_SECRET` debe ser **idéntico** al de `user-service` — este servicio valida tokens, no los emite. `CORS_ORIGIN` acepta varios orígenes separados por coma.

## Comandos

```bash
npm run start:dev
npm run build
npm run test
npm run lint
```

## Endpoints HTTP (todos requieren JWT)

| Método | Ruta                | Descripción                                              |
|--------|---------------------|------------------------------------------------------------|
| POST   | `/workouts`         | Guarda un entrenamiento (`403` si `userId` del body ≠ del token) |
| GET    | `/workouts/:userId` | Historial del usuario (`403` si `:userId` ≠ el del token) |
| GET    | `/exercises?group=` | Catálogo de ejercicios, opcionalmente filtrado por grupo muscular |

## Arquitectura hexagonal

```
src/
├── main.ts                                    # App híbrida: HTTP + microservicio RMQ
├── app.module.ts
├── workout.module.ts                          # Wiring: puertos → adaptadores
├── domain/
│   ├── workout.ts                              # Workout, WorkoutSet, WorkoutAnalytics (planos)
│   ├── exercise.ts
│   └── ports/
│       ├── workout-repository.port.ts          # WORKOUT_REPOSITORY
│       ├── exercise-repository.port.ts         # EXERCISE_REPOSITORY
│       ├── workout-event-publisher.port.ts     # WORKOUT_EVENT_PUBLISHER
│       └── cache.port.ts                       # CACHE_STORE
├── application/
│   ├── dto/
│   ├── create-workout.use-case.ts              # Guarda + publica evento con contexto reciente
│   ├── get-user-workouts.use-case.ts
│   ├── list-exercises.use-case.ts
│   └── apply-analytics-result.use-case.ts      # Usado por el consumer de RabbitMQ
└── infrastructure/
    ├── persistence/
    │   ├── workout.schema.ts / exercise.schema.ts   # Mongoose
    │   ├── mongoose-workout.repository.ts
    │   ├── mongoose-exercise.repository.ts
    │   └── exercise-seeder.ts                       # Semilla el catálogo al arrancar
    ├── messaging/
    │   ├── rabbitmq-workout-event-publisher.ts      # Implementa WorkoutEventPublisherPort
    │   └── analytics-result.consumer.ts             # @EventPattern('analytics_completed')
    ├── security/
    │   └── jwt.strategy.ts                          # Solo valida — no emite tokens
    ├── cache/
    │   └── redis-cache.store.ts                     # Implementa CacheStorePort (ioredis)
    └── http/
        ├── workouts.controller.ts                   # Incluye el chequeo de ownership
        └── exercises.controller.ts
```

**Nota de contrato API:** el dominio usa `id`, pero la respuesta HTTP mapea a `_id` (estilo Mongo) en la capa de controllers, para no romper al frontend. Ver `toResponse()` en `workouts.controller.ts` / `exercises.controller.ts`.

## Arquitectura híbrida (HTTP + RabbitMQ)

`main.ts` crea una sola app NestJS que sirve HTTP **y** consume mensajes simultáneamente:

```typescript
await app.connectMicroservice({
  transport: Transport.RMQ,
  options: { queue: 'analytics_completed_queue', queueOptions: { durable: true }, noAck: false },
});
await app.startAllMicroservices();
await app.listen(3000);
```

El publisher (`workouts_created_queue`) se registra por separado en `workout.module.ts` vía `ClientsModule.registerAsync`, inyectado en `RabbitMqWorkoutEventPublisher` bajo el token `RABBITMQ_CLIENT`.

## Payload publicado — `workout_created`

```json
{
  "workoutId": "6884f1a2c3...",
  "userId": "uuid-de-postgres",
  "date": "2026-07-23",
  "bodyWeight": 82.5,
  "workout": [{ "exercise": "Squat", "sets": 4, "reps": 5, "weight": 140 }],
  "recentWorkouts": [
    { "date": "2026-07-16", "workout": [...], "analytics": { "estimatedOneRepMax": { "Squat": 160.0 } } }
  ]
}
```

`recentWorkouts` son las últimas 8 sesiones del usuario (proyección liviana), para que `analytics-worker` calcule tendencias sin necesitar base de datos propia.

## Payload consumido — `analytics_completed`

```json
{
  "workoutId": "6884f1a2c3...",
  "userId": "uuid-de-postgres",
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

`ApplyAnalyticsResultUseCase` hace `$set` de este objeto completo sobre `Workout.analytics`, identificado por `workoutId`.

## Seguridad y resiliencia

- **`helmet`** en `main.ts` — agrega cabeceras de seguridad HTTP y elimina `X-Powered-By`.
- **Rate limiting** (`@nestjs/throttler`) — 100 req/min por IP en todos los endpoints.
- **CORS configurable** vía `CORS_ORIGIN` — ya no hardcodeado en el código.

## Cache (Redis)

`ListExercisesUseCase` cachea el catálogo de ejercicios (`exercises:<group|all>`, TTL 1h) — es la ruta de mayor beneficio en este servicio: datos casi estáticos, leídos en cada carga del formulario de workout. `ExerciseSeeder` invalida la clave `exercises:all` tras sembrar el catálogo por primera vez.

`GET /workouts/:userId` **no** se cachea a propósito: se invalidaría en dos flujos distintos (`CreateWorkoutUseCase` y `ApplyAnalyticsResultUseCase`, que llega de forma asíncrona vía RabbitMQ), y el query a Mongo ya es rápido por estar indexado en `userId` — el costo de invalidación no se justifica frente al beneficio.

Redis es infraestructura **compartida** con `user-service` (mismo patrón que ya usan con RabbitMQ) — cada servicio prefija sus claves (`workout-service:exercises:...`) para no chocar entre sí. Nunca es la fuente de verdad: si se cae, todo sigue funcionando leyendo directo de Mongo.

**Puerto:** `domain/ports/cache.port.ts` (`CacheStorePort`, token `CACHE_STORE`) — implementado por `infrastructure/cache/redis-cache.store.ts`.

## Protocolo de wrapping RabbitMQ (crítico)

NestJS `ClientProxy.emit()` envuelve como `{"pattern": "...", "data": {...}}`. `analytics-worker` (Python) debe desenvolver al consumir y volver a envolver al publicar con el mismo formato — si no coincide el `pattern`, el `@EventPattern` de este servicio nunca dispara.

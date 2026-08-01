# Reps.io

Strength training tracker built on an **event-driven microservices architecture (EDD)**, with AI-assisted analytics and **hexagonal (ports & adapters)** architecture across every backend service.

## Services

| Service                          | Tech                            | Port       | Responsibility                                             |
|------------------------------------|--------------------------------|------------|-----------------------------------------------------------|
| `frontend`                       | Angular 17 + Angular Material  | 4200       | UI, single entry point (reverse proxy via nginx)            |
| `backend/workout-service`        | NestJS + MongoDB + RabbitMQ    | 3000       | Workouts, exercises, publishes/consumes analytics events   |
| `backend/user-service`           | NestJS + PostgreSQL + JWT      | 3001       | Registration, login, user profile                          |
| `backend/analytics-worker`       | Python (Flask + pika)          | 5000       | Analytics calculations + AI coaching tip (stateless)        |
| `backend/leaderboard-service`    | *(planned — see [leaderboard-plan.md](./leaderboard-plan.md))* | 3002 | User ranking by 1RM / Wilks |

## Infrastructure

| Container           | Port         | Purpose                                  |
|----------------------|--------------|--------------------------------------------|
| `repsio_mongo`      | 27017        | `workout-service` data                     |
| `repsio_postgres`   | 5432         | `user-service` data                        |
| `repsio_rabbitmq`   | 5672 / 15672 | AMQP broker (management UI on 15672)       |
| `repsio_redis`      | 6379         | Shared cache (`workout-service` + `user-service`, each with its own key prefix) |

```bash
docker compose up -d --build
```

Brings up the whole stack: infrastructure + the 4 application services + frontend, behind nginx at `http://localhost:4200`.

To rebuild only what changed:
```bash
docker compose up -d --build workout-service analytics-worker frontend
```

## Backend architecture: hexagonal (ports & adapters)

`user-service` and `workout-service` (NestJS) and `analytics-worker` (Python) all follow the same shape:

```
src/
├── domain/            # Plain entities + port interfaces (no framework decorators)
│   └── ports/          # UserRepositoryPort, WorkoutRepositoryPort, etc. — each with its own DI token
├── application/        # Use cases — depend only on ports, never on ORM/HTTP/RabbitMQ directly
│   └── dto/
└── infrastructure/      # Concrete adapters
    ├── persistence/      # TypeORM / Mongoose
    ├── security/         # bcrypt, JWT
    ├── messaging/         # RabbitMQ publisher/consumer
    └── http/              # Controllers — call use cases, never touch the ORM directly
```

A single root module per service (`user.module.ts`, `workout.module.ts`) wires each port to its adapter via `{ provide: TOKEN, useClass: Adapter }`.

## Security, cache and resilience (user-service / workout-service)

- **Rate limiting** (`@nestjs/throttler`) — 100 req/min per IP; login/register have a stricter limit (5 req/min) against brute force.
- **`helmet`** — HTTP security headers, strips `X-Powered-By`.
- **Configurable CORS** via `CORS_ORIGIN` (env var, supports multiple comma-separated origins) — no longer hardcoded.
- **Redis cache** per service, via the same ports pattern: `CacheStorePort` (domain) + `RedisCacheStore` (infrastructure). `workout-service` caches the exercise catalog (near-static, 1h TTL); `user-service` caches the user profile (5 min TTL, invalidated on every `PATCH`). Redis is **shared** infrastructure across services (same pattern as RabbitMQ), each one prefixes its own keys — it's never the source of truth, so everything keeps working by reading straight from the database if it goes down.

## Data flow (event-driven)

```
Angular ──POST /workouts (JWT)──▶ workout-service
                                      │
                                1. Saves to MongoDB
                                2. Responds 201 (immediately, doesn't wait on analytics)
                                3. Publishes "workout_created" ──▶ RabbitMQ
                                                                    │
                                                                    ▼
                                                          analytics-worker (Python)
                                                          1RM · Wilks · plateau · push/pull
                                                          · injury risk · progression
                                                          · coaching tip (10% Gemini / 90% pool)
                                                                    │
                                                    RabbitMQ ◀── publishes "analytics_completed"
                                      │
                                      ▼
                        workout-service (RMQ consumer)
                        Updates Workout.analytics in MongoDB
```

## RabbitMQ queues

| Queue                          | Producer             | Consumer             |
|----------------------------------|----------------------|----------------------|
| `workout_created_queue`        | `workout-service`    | `analytics-worker`   |
| `analytics_completed_queue`    | `analytics-worker`   | `workout-service`    |

**Wrapping protocol (critical):** NestJS `ClientProxy.emit()` wraps messages as `{"pattern": "...", "data": {...}}`. Python must unwrap on consume (`raw.get('data', raw)`) and re-wrap on publish.

## Architecture rules (non-negotiable)

- Only `workout-service` reads from/writes to MongoDB.
- Only `user-service` reads from/writes to PostgreSQL.
- `analytics-worker` is permanently stateless — no database of its own, all the information arrives in the message payload.
- Analytics never blocks the HTTP response — the `201` is returned before Python processes anything.
- Every `workout-service` and `user-service` endpoint (except register/login) requires a JWT, and verifies that the user can only access their own data.

## Authentication

`user-service` issues the JWT (`POST /auth/login`, `POST /auth/register`). `workout-service` **validates** that same token (shares `JWT_SECRET`) but never issues one — each service does only what it's responsible for.

## Development setup (without Docker, per service)

```bash
# Infrastructure (always in Docker)
docker compose up -d mongo postgres rabbitmq

# user-service
cd backend/user-service && npm run start:dev

# workout-service
cd backend/workout-service && npm run start:dev

# analytics-worker
cd backend/analytics-worker && pip install -r requirements.txt && python app.py

# frontend
cd frontend && npm start
```

Each service has its own README with details on endpoints, environment variables, and internal structure — see the respective folders.

## Repository structure

```
RepsIo/
├── docker-compose.yml
├── leaderboard-plan.md          # Design for the next microservice
├── frontend/                     # Angular 17 + Angular Material
└── backend/
    ├── workout-service/          # NestJS — workouts + exercises + RabbitMQ (hexagonal)
    ├── user-service/             # NestJS — auth + profile (hexagonal)
    └── analytics-worker/         # Python — calculations + AI (hexagonal, stateless)
```

Monorepo by deliberate choice: all services share contracts (JWT, DTOs, queue protocol) that change together, and `docker-compose.yml` orchestrates everything from a single place.

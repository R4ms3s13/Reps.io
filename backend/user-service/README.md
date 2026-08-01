# Reps.io — User Service

NestJS microservice dedicated to users and authentication. It's the **only service with access to PostgreSQL**. **Hexagonal (ports & adapters)** architecture.

## Responsibilities

1. User registration (password hashing with bcrypt).
2. Login and JWT issuance.
3. Reading and updating the authenticated user's profile.

## Environment variables

```
PORT=3001
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_USER=repsio
POSTGRES_PASSWORD=repsio
POSTGRES_DB=repsio_users
JWT_SECRET=change_this_secret_in_production
JWT_EXPIRES_IN=7d
REDIS_URL=redis://localhost:6379
CORS_ORIGIN=http://localhost:4200
```

> `synchronize: true` (TypeORM) is enabled for development only — adding new columns to the entity applies them automatically on startup. Use migrations before production.
> `CORS_ORIGIN` accepts multiple comma-separated origins.

## Commands

```bash
npm run start:dev   # watch mode
npm run build
npm run test
npm run lint
```

## HTTP endpoints

| Method | Route            | Auth | Description                                    |
|--------|------------------|------|-------------------------------------------------|
| POST   | `/auth/register` | —    | Creates a user, returns `{ user, accessToken }`  |
| POST   | `/auth/login`    | —    | Validates credentials, returns `{ user, accessToken }` |
| GET    | `/users/profile` | JWT  | Authenticated user's profile                    |
| PATCH  | `/users/profile` | JWT  | Updates profile fields (all optional)            |
| GET    | `/users/:id`     | JWT  | Returns the profile of the token's user (see note) |

> **Note:** `GET /users/:id` ignores the URL's `:id` and always returns the authenticated user's own profile — it doesn't expose other users' profiles. If looking up other users is needed (e.g. for the leaderboard), don't reuse this route: create an internal service-to-service endpoint with its own auth mechanism.

## Security and resilience

- **`helmet`** in `main.ts` — adds HTTP security headers and strips `X-Powered-By`.
- **Rate limiting** (`@nestjs/throttler`) — 100 req/min per IP by default; `POST /auth/login` and `POST /auth/register` have a stricter limit (5 req/min) against brute force.
- **Configurable CORS** via `CORS_ORIGIN` — no longer hardcoded.

## Cache (Redis)

`GetProfileUseCase` caches the profile (`profile:<userId>`, 5 min TTL) because it's read on every frontend navigation (avatar, drawer) but changes infrequently. `UpdateProfileUseCase` invalidates the key on every write — it never overwrites it directly, so `GetProfileUseCase` always repopulates from Postgres with fresh data after a change.

Redis is **shared** infrastructure with `workout-service` (same pattern already used with RabbitMQ) — each service prefixes its keys (`user-service:profile:...`) so they don't collide. Redis is never the source of truth: if it goes down or is flushed, everything keeps working by reading straight from Postgres, just a bit slower.

**Port:** `domain/ports/cache.port.ts` (`CacheStorePort`, token `CACHE_STORE`) — implemented by `infrastructure/cache/redis-cache.store.ts`.

## Hexagonal architecture

```
src/
├── main.ts
├── app.module.ts
├── user.module.ts                          # Wiring: connects each port to its adapter
├── domain/
│   ├── user.ts                              # Domain entity (plain class, no decorators)
│   └── ports/
│       ├── user-repository.port.ts          # USER_REPOSITORY (DI token)
│       ├── password-hasher.port.ts          # PASSWORD_HASHER
│       ├── token-issuer.port.ts             # TOKEN_ISSUER
│       └── cache.port.ts                    # CACHE_STORE
├── application/
│   ├── dto/                                 # class-validator DTOs
│   ├── register-user.use-case.ts
│   ├── login-user.use-case.ts
│   ├── get-profile.use-case.ts
│   └── update-profile.use-case.ts
└── infrastructure/
    ├── persistence/
    │   ├── user.orm-entity.ts               # TypeORM @Entity (table 'users')
    │   └── typeorm-user.repository.ts        # Implements UserRepositoryPort
    ├── security/
    │   ├── bcrypt-password-hasher.ts         # Implements PasswordHasherPort
    │   ├── jwt-token-issuer.ts               # Implements TokenIssuerPort
    │   └── jwt.strategy.ts                   # Passport strategy (Bearer)
    ├── cache/
    │   └── redis-cache.store.ts              # Implements CacheStorePort (ioredis)
    └── http/
        └── auth.controller.ts                # Single controller — calls the use cases
```

**Rule:** `domain/` and `application/` never import TypeORM, bcrypt, or `@nestjs/jwt` directly — only the interfaces from `domain/ports/`. Every external dependency lives in `infrastructure/` and is wired via dependency injection in `user.module.ts`.

## User entity (PostgreSQL, `users` table)

| Column             | Type      | Notes                          |
|--------------------|-----------|--------------------------------|
| `id`               | uuid (PK) | Auto-generated                  |
| `email`            | string    | Unique                          |
| `username`         | string    | Unique                          |
| `passwordHash`     | string    | bcrypt, 10 rounds               |
| `displayName`      | string    | Nullable                        |
| `firstName`        | string    | Nullable                        |
| `lastName`         | string    | Nullable                        |
| `gender`           | string    | `masculino` / `femenino` / `otro`, nullable |
| `age`              | int       | Nullable, 0–120                 |
| `weight`           | float     | kg, nullable                    |
| `height`           | float     | cm, nullable                    |
| `favoriteExercise` | string    | Nullable                        |
| `country`          | string    | Nullable                        |
| `gym`              | string    | Nullable                        |
| `createdAt`        | timestamp | Auto                            |
| `updatedAt`        | timestamp | Auto                            |

## Authentication flow

```
Client                              user-service
  │                                     │
  │  POST /auth/login                    │
  │  { email, password }                 │
  │ ────────────────────────────────────▶│  LoginUserUseCase
  │                                      │   → BcryptPasswordHasher.compare()
  │                                      │   → JwtTokenIssuer.sign({ sub, email, username })
  │  { user, accessToken }               │
  │ ◀──────────────────────────────────  │
  │                                       │
  │  PATCH /users/profile                │
  │  Authorization: Bearer <token>       │
  │ ────────────────────────────────────▶│  JwtStrategy.validate() → UpdateProfileUseCase
  │  { ...updated user }                 │
  │ ◀──────────────────────────────────  │
```

`JWT_SECRET` is shared with `workout-service`, which validates (but never issues) these same tokens.

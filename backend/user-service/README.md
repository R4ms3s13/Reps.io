# Reps.io — User Service

Microservicio NestJS dedicado a usuarios y autenticación. Es el **único servicio con acceso a PostgreSQL**. Arquitectura **hexagonal (ports & adapters)**.

## Responsabilidades

1. Registro de usuarios (hash de contraseña con bcrypt).
2. Login y emisión de JWT.
3. Lectura y actualización del perfil del usuario autenticado.

## Variables de entorno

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

> `synchronize: true` (TypeORM) está habilitado solo para desarrollo — agregar columnas nuevas a la entidad las aplica automáticamente al arrancar. Usar migraciones antes de producción.
> `CORS_ORIGIN` acepta varios orígenes separados por coma.

## Comandos

```bash
npm run start:dev   # modo watch
npm run build
npm run test
npm run lint
```

## Endpoints HTTP

| Método | Ruta             | Auth | Descripción                                    |
|--------|------------------|------|-------------------------------------------------|
| POST   | `/auth/register` | —    | Crea usuario, devuelve `{ user, accessToken }`  |
| POST   | `/auth/login`    | —    | Valida credenciales, devuelve `{ user, accessToken }` |
| GET    | `/users/profile` | JWT  | Perfil del usuario autenticado                  |
| PATCH  | `/users/profile` | JWT  | Actualiza campos del perfil (todos opcionales)  |
| GET    | `/users/:id`     | JWT  | Devuelve el perfil del usuario del token (ver nota) |

> **Nota:** `GET /users/:id` ignora el `:id` de la URL y siempre devuelve el perfil del usuario autenticado — no expone perfiles ajenos. Si se necesita lookup de otros usuarios (p. ej. para el leaderboard), no reusar esta ruta: crear un endpoint interno de servicio-a-servicio con su propio mecanismo de auth.

## Seguridad y resiliencia

- **`helmet`** en `main.ts` — agrega cabeceras de seguridad HTTP y elimina `X-Powered-By`.
- **Rate limiting** (`@nestjs/throttler`) — 100 req/min por IP por defecto; `POST /auth/login` y `POST /auth/register` tienen un límite más estricto (5 req/min) contra fuerza bruta.
- **CORS configurable** vía `CORS_ORIGIN` — ya no hardcodeado en el código.

## Cache (Redis)

`GetProfileUseCase` cachea el perfil (`profile:<userId>`, TTL 5 min) porque se lee en cada navegación del frontend (avatar, drawer) pero cambia con poca frecuencia. `UpdateProfileUseCase` invalida la clave en cada escritura — nunca la sobreescribe directamente, así `GetProfileUseCase` siempre repuebla desde Postgres con datos frescos tras un cambio.

Redis es infraestructura **compartida** con `workout-service` (mismo patrón que ya usan con RabbitMQ) — cada servicio prefija sus claves (`user-service:profile:...`) para no chocar entre sí. Redis nunca es la fuente de verdad: si se cae o se vacía, todo sigue funcionando leyendo directo de Postgres, solo un poco más lento.

**Puerto:** `domain/ports/cache.port.ts` (`CacheStorePort`, token `CACHE_STORE`) — implementado por `infrastructure/cache/redis-cache.store.ts`.

## Arquitectura hexagonal

```
src/
├── main.ts
├── app.module.ts
├── user.module.ts                          # Wiring: conecta cada puerto con su adaptador
├── domain/
│   ├── user.ts                              # Entidad de dominio (clase plana, sin decoradores)
│   └── ports/
│       ├── user-repository.port.ts          # USER_REPOSITORY (token DI)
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
    │   ├── user.orm-entity.ts               # @Entity de TypeORM (tabla 'users')
    │   └── typeorm-user.repository.ts        # Implementa UserRepositoryPort
    ├── security/
    │   ├── bcrypt-password-hasher.ts         # Implementa PasswordHasherPort
    │   ├── jwt-token-issuer.ts               # Implementa TokenIssuerPort
    │   └── jwt.strategy.ts                   # Passport strategy (Bearer)
    ├── cache/
    │   └── redis-cache.store.ts              # Implementa CacheStorePort (ioredis)
    └── http/
        └── auth.controller.ts                # Único controller — llama a los casos de uso
```

**Regla:** `domain/` y `application/` nunca importan TypeORM, bcrypt ni `@nestjs/jwt` directamente — solo las interfaces de `domain/ports/`. Toda dependencia externa vive en `infrastructure/` y se conecta vía inyección de dependencias en `user.module.ts`.

## Entidad User (PostgreSQL, tabla `users`)

| Columna            | Tipo      | Notas                          |
|--------------------|-----------|--------------------------------|
| `id`               | uuid (PK) | Generado automáticamente        |
| `email`            | string    | Único                           |
| `username`         | string    | Único                           |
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

## Flujo de autenticación

```
Cliente                            user-service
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
  │  { ...user actualizado }             │
  │ ◀──────────────────────────────────  │
```

`JWT_SECRET` es compartido con `workout-service`, que valida (pero nunca emite) estos mismos tokens.

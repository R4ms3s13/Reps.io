# Reps.io

Rastreador de entrenamientos de fuerza construido sobre una **arquitectura de microservicios orientada a eventos (EDD)**, con analítica asistida por IA y arquitectura **hexagonal (ports & adapters)** en cada servicio backend.

## Servicios

| Servicio                        | Tecnología                    | Puerto     | Responsabilidad                                          |
|----------------------------------|--------------------------------|------------|-----------------------------------------------------------|
| `frontend`                       | Angular 17 + Angular Material  | 4200       | UI, único punto de entrada (proxy inverso vía nginx)       |
| `backend/workout-service`        | NestJS + MongoDB + RabbitMQ    | 3000       | Workouts, ejercicios, publica/consume eventos de análisis  |
| `backend/user-service`           | NestJS + PostgreSQL + JWT      | 3001       | Registro, login, perfil de usuario                         |
| `backend/analytics-worker`       | Python (Flask + pika)          | 5000       | Cálculos de análisis + coaching tip con IA (stateless)      |
| `backend/leaderboard-service`    | *(planeado — ver [leaderboard-plan.md](./leaderboard-plan.md))* | 3002 | Ranking de usuarios por 1RM / Wilks |

## Infraestructura

| Contenedor         | Puerto        | Uso                                   |
|---------------------|--------------|-----------------------------------------|
| `repsio_mongo`      | 27017        | Datos de `workout-service`              |
| `repsio_postgres`   | 5432         | Datos de `user-service`                 |
| `repsio_rabbitmq`   | 5672 / 15672 | Broker AMQP (UI de management en 15672) |
| `repsio_redis`      | 6379         | Cache compartido (`workout-service` + `user-service`, cada uno con su propio prefijo de claves) |

```bash
docker compose up -d --build
```

Levanta todo el stack: infraestructura + los 4 servicios de aplicación + frontend, detrás de nginx en `http://localhost:4200`.

Para reconstruir solo lo que cambió:
```bash
docker compose up -d --build workout-service analytics-worker frontend
```

## Arquitectura de cada servicio backend: hexagonal (ports & adapters)

`user-service` y `workout-service` (NestJS) y `analytics-worker` (Python) siguen la misma forma:

```
src/
├── domain/            # Entidades planas + interfaces de puertos (sin decoradores de framework)
│   └── ports/          # UserRepositoryPort, WorkoutRepositoryPort, etc. — cada uno con su token de DI
├── application/        # Casos de uso — dependen solo de puertos, nunca de ORM/HTTP/RabbitMQ directo
│   └── dto/
└── infrastructure/      # Adaptadores concretos
    ├── persistence/      # TypeORM / Mongoose
    ├── security/         # bcrypt, JWT
    ├── messaging/         # RabbitMQ publisher/consumer
    └── http/              # Controllers — llaman casos de uso, nunca ORM directo
```

Un módulo raíz por servicio (`user.module.ts`, `workout.module.ts`) conecta cada puerto con su adaptador vía `{ provide: TOKEN, useClass: Adapter }`.

## Seguridad, cache y resiliencia (user-service / workout-service)

- **Rate limiting** (`@nestjs/throttler`) — 100 req/min por IP; login/registro con límite más estricto (5 req/min) contra fuerza bruta.
- **`helmet`** — cabeceras de seguridad HTTP, elimina `X-Powered-By`.
- **CORS configurable** vía `CORS_ORIGIN` (env var, admite múltiples orígenes separados por coma) — ya no hardcodeado.
- **Cache Redis** por servicio, vía el mismo patrón de puertos: `CacheStorePort` (dominio) + `RedisCacheStore` (infraestructura). `workout-service` cachea el catálogo de ejercicios (near-static, TTL 1h); `user-service` cachea el perfil de usuario (TTL 5 min, invalidado en cada `PATCH`). Redis es infraestructura **compartida** entre servicios (mismo patrón que RabbitMQ), cada uno prefija sus claves — nunca es la fuente de verdad, si se cae todo sigue funcionando leyendo de la base directamente.

## Flujo de datos (evento-driven)

```
Angular ──POST /workouts (JWT)──▶ workout-service
                                      │
                                1. Guarda en MongoDB
                                2. Responde 201 (inmediato, no espera análisis)
                                3. Publica "workout_created" ──▶ RabbitMQ
                                                                    │
                                                                    ▼
                                                          analytics-worker (Python)
                                                          1RM · Wilks · plateau · push/pull
                                                          · riesgo de lesión · progresión
                                                          · coaching tip (10% Gemini / 90% pool)
                                                                    │
                                                    RabbitMQ ◀── publica "analytics_completed"
                                      │
                                      ▼
                        workout-service (consumer RMQ)
                        Actualiza Workout.analytics en MongoDB
```

## Colas de RabbitMQ

| Cola                          | Productor           | Consumidor         |
|--------------------------------|----------------------|----------------------|
| `workout_created_queue`        | `workout-service`    | `analytics-worker`   |
| `analytics_completed_queue`    | `analytics-worker`   | `workout-service`    |

**Protocolo de wrapping (crítico):** NestJS `ClientProxy.emit()` envuelve como `{"pattern": "...", "data": {...}}`. Python debe desenvolver al consumir (`raw.get('data', raw)`) y volver a envolver al publicar.

## Reglas de arquitectura (no negociables)

- Solo `workout-service` lee/escribe MongoDB.
- Solo `user-service` lee/escribe PostgreSQL.
- `analytics-worker` es permanentemente stateless — sin base de datos propia, toda la información le llega en el payload del mensaje.
- El análisis nunca bloquea la respuesta HTTP — el `201` se devuelve antes de que Python procese nada.
- Todos los endpoints de `workout-service` y `user-service` (excepto registro/login) requieren JWT, y verifican que el usuario solo acceda a sus propios datos.

## Autenticación

`user-service` emite el JWT (`POST /auth/login`, `POST /auth/register`). `workout-service` **valida** ese mismo token (comparte `JWT_SECRET`) pero nunca lo emite — cada servicio solo hace lo que le corresponde.

## Setup en desarrollo (sin Docker, por servicio)

```bash
# Infraestructura (siempre en Docker)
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

Cada servicio tiene su propio README con detalle de endpoints, variables de entorno y estructura interna — ver las carpetas respectivas.

## Estructura del repositorio

```
RepsIo/
├── docker-compose.yml
├── leaderboard-plan.md          # Diseño del próximo microservicio
├── frontend/                     # Angular 17 + Angular Material
└── backend/
    ├── workout-service/          # NestJS — workouts + exercises + RabbitMQ (hexagonal)
    ├── user-service/             # NestJS — auth + perfil (hexagonal)
    └── analytics-worker/         # Python — cálculos + IA (hexagonal, stateless)
```

Monorepo por decisión deliberada: todos los servicios comparten contratos (JWT, DTOs, protocolo de colas) que cambian juntos, y `docker-compose.yml` orquesta todo desde un solo lugar.

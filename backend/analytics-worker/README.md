# Reps.io — Analytics Worker

Servicio Python **permanentemente stateless** — no tiene base de datos propia; toda la información que necesita llega en el payload del mensaje. Arquitectura **hexagonal (ports & adapters)**. Expone únicamente un healthcheck en Flask (puerto 5000); el trabajo real ocurre en un hilo consumidor de RabbitMQ.

## Responsabilidades

1. Consumir `workout_created_queue`.
2. Ejecutar todos los cálculos de análisis en memoria (dominio puro, sin dependencias externas).
3. Generar un coaching tip (10% de las veces vía Gemini, 90% de un pool predefinido).
4. Publicar el resultado en `analytics_completed_queue`.

## Variables de entorno

```
RABBITMQ_URL=amqp://guest:guest@localhost:5672
GOOGLE_API_KEY=tu_api_key_de_gemini   # opcional — sin ella, todos los tips salen del pool predefinido
```

## Comandos

```bash
pip install -r requirements.txt
python app.py
```

## Arquitectura hexagonal

```
analytics-worker/
├── app.py                                    # Entry point: Flask (healthcheck) + hilo consumer
├── domain/                                    # Lógica de negocio pura — sin imports externos
│   ├── calculator.py                          # 1RM, volumen, Wilks, milestones
│   ├── analyzer.py                            # Plateau, riesgo de lesión, push/pull ratio
│   └── recommender.py                         # Progresión doble por ejercicio
├── application/
│   ├── ports.py                               # CoachingTipProvider (puerto abstracto, ABC)
│   └── analytics_service.py                   # process_workout() — el caso de uso, orquesta domain/
└── infrastructure/
    ├── ai/
    │   └── gemini_coach.py                    # Implementa CoachingTipProvider vía Gemini
    └── messaging/
        └── consumer.py                        # Adaptador RabbitMQ (pika) — instancia el adaptador de IA
```

**Regla:** `domain/` no importa nada de `infrastructure/` ni de librerías externas de IA/mensajería — son funciones puras testeables sin mocks. `application/analytics_service.py` recibe el `CoachingTipProvider` como parámetro (inyección manual), nunca importa `gemini_coach.py` directamente.

## Healthcheck

```
GET /health  →  { "status": "ok" }
```

Flask corre en el hilo principal; el consumer de pika corre en un hilo daemon. Un solo proceso — **no usar gunicorn** con múltiples workers, rompería el consumer al duplicarlo.

## Análisis implementados (`domain/`)

### 1RM estimado — Epley (por ejercicio)
```
1RM = weight × (1 + reps / 30)
```
Se toma el mejor set por ejercicio de la sesión actual.

### Cambio de volumen semanal
```
volumen = Σ (sets × reps × weight)
cambio% = (volumen_actual − avg_últimas_4) / avg_últimas_4 × 100
```

### Wilks Score
Normaliza fuerza relativa al peso corporal. Solo se calcula si el entrenamiento incluye Sentadilla, Press de Banca y Peso Muerto (total SBD, detectado por keywords). Retorna `null` en caso contrario.

### Plateau detection
Si el 1RM de un ejercicio no supera ninguno de los últimos 3 registros históricos → plateau. Requiere mínimo 3 sesiones previas de ese ejercicio.

### Riesgo de lesión (regla del 10%)
Si el volumen de la sesión supera en más del 10% el promedio de las últimas 4 sesiones → `injuryRiskFlag: true`.

### Push/Pull ratio
Ratio de volumen empuje vs. tracción en la sesión actual + últimas 3.
- `1.0` = equilibrado · `> 1.5` = dominancia de empuje · `< 0.67` = dominancia de tracción · `null` = datos insuficientes.

### Progresión doble (por ejercicio)
- `reps < 8` → +1 rep, mismo peso.
- `reps = 8` → sube peso (+2.5 kg tren superior / +5 kg tren inferior) y resetea a 5 reps.

### Coaching tip (`application/ports.py` + `infrastructure/ai/gemini_coach.py`)
Solo **10%** de las veces se llama realmente a Gemini (`_AI_TIP_PROBABILITY = 0.1`) — el resto sale de un pool estático en español. Cualquier fallo o timeout de Gemini también cae al pool, así que `coachingTip` nunca llega vacío. La llamada a Gemini está acotada a 15s con un `ThreadPoolExecutor` porque el SDK de Google no respeta de forma confiable su propio parámetro `timeout` en el reintento interno de gRPC — sin este límite duro, una conexión rota podría colgar indefinidamente el consumidor (single-threaded) de RabbitMQ.

## Mensajes

### Entrada — `workout_created_queue`

```json
{
  "workoutId": "6884f1a2c3...",
  "userId": "uuid-de-postgres",
  "date": "2026-07-23",
  "bodyWeight": 82.5,
  "gender": "M",
  "workout": [
    { "exercise": "Squat", "sets": 4, "reps": 5, "weight": 140 },
    { "exercise": "Deadlift", "sets": 3, "reps": 3, "weight": 160 }
  ],
  "recentWorkouts": [
    {
      "date": "2026-07-16",
      "workout": [...],
      "analytics": { "estimatedOneRepMax": { "Squat": 160.0, "Deadlift": 175.0 } }
    }
  ]
}
```

> `recentWorkouts` lo adjunta `workout-service` antes de publicar — las últimas 8 sesiones del usuario con su 1RM histórico. Así este worker calcula tendencias sin necesitar base de datos.

### Salida — `analytics_completed_queue`

```json
{
  "workoutId": "6884f1a2c3...",
  "userId": "uuid-de-postgres",
  "estimatedOneRepMax":         { "Squat": 166.7, "Deadlift": 183.6 },
  "weeklyVolumeChange":         12.5,
  "wilksScore":                 312.4,
  "plateauDetected":            { "Squat": false, "Deadlift": false },
  "injuryRiskFlag":             false,
  "pushPullRatio":              1.2,
  "progressionRecommendations": { "Squat": "4×6 @ 140 kg  (+1 rep)", "Deadlift": "3×4 @ 160 kg  (+1 rep)" },
  "achievedMilestones":         ["New Deadlift PR: 183.6 kg (anterior: 178.0 kg)"],
  "coachingTip":                "Excelente sesión, tu Peso Muerto está en racha..."
}
```

> `workoutId` se devuelve intacto — `workout-service` lo usa para el `findByIdAndUpdate` en MongoDB.

## Regla fundamental

Este worker **nunca** debe conectarse a MongoDB ni a PostgreSQL. Si en algún punto parece necesitarlo, es señal de que falta un dato en el payload del evento, no de que deba romperse el aislamiento de datos.

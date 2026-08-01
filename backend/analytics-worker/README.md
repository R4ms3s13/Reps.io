# Reps.io — Analytics Worker

Permanently **stateless** Python service — it has no database of its own; all the information it needs arrives in the message payload. **Hexagonal (ports & adapters)** architecture. Only exposes a Flask healthcheck (port 5000); the real work happens in a RabbitMQ consumer thread.

## Responsibilities

1. Consume `workout_created_queue`.
2. Run all analytics calculations in memory (pure domain logic, no external dependencies).
3. Generate a coaching tip (10% of the time via Gemini, 90% from a predefined pool).
4. Publish the result to `analytics_completed_queue`.

## Environment variables

```
RABBITMQ_URL=amqp://guest:guest@localhost:5672
GOOGLE_API_KEY=your_gemini_api_key   # optional — without it, all tips come from the predefined pool
```

## Commands

```bash
pip install -r requirements.txt
python app.py
```

## Hexagonal architecture

```
analytics-worker/
├── app.py                                    # Entry point: Flask (healthcheck) + consumer thread
├── domain/                                    # Pure business logic — no external imports
│   ├── calculator.py                          # 1RM, volume, Wilks, milestones
│   ├── analyzer.py                            # Plateau, injury risk, push/pull ratio
│   └── recommender.py                         # Double progression per exercise
├── application/
│   ├── ports.py                               # CoachingTipProvider (abstract port, ABC)
│   └── analytics_service.py                   # process_workout() — the use case, orchestrates domain/
└── infrastructure/
    ├── ai/
    │   └── gemini_coach.py                    # Implements CoachingTipProvider via Gemini
    └── messaging/
        └── consumer.py                        # RabbitMQ adapter (pika) — instantiates the AI adapter
```

**Rule:** `domain/` imports nothing from `infrastructure/` or from external AI/messaging libraries — they are pure functions, testable without mocks. `application/analytics_service.py` receives the `CoachingTipProvider` as a parameter (manual injection), never imports `gemini_coach.py` directly.

## Healthcheck

```
GET /health  →  { "status": "ok" }
```

Flask runs on the main thread; the pika consumer runs on a daemon thread. Single process — **don't use gunicorn** with multiple workers, it would break the consumer by duplicating it.

## Implemented analytics (`domain/`)

### Estimated 1RM — Epley (per exercise)
```
1RM = weight × (1 + reps / 30)
```
The best set per exercise from the current session is used.

### Weekly volume change
```
volume = Σ (sets × reps × weight)
change% = (current_volume − avg_last_4) / avg_last_4 × 100
```

### Wilks Score
Normalizes relative strength to body weight. Only calculated if the workout includes Squat, Bench Press and Deadlift (total SBD, detected by keywords). Returns `null` otherwise.

### Plateau detection
If an exercise's 1RM doesn't beat any of the last 3 historical records → plateau. Requires at least 3 previous sessions of that exercise.

### Injury risk (10% rule)
If the session's volume exceeds the average of the last 4 sessions by more than 10% → `injuryRiskFlag: true`.

### Push/Pull ratio
Push vs. pull volume ratio in the current session + last 3.
- `1.0` = balanced · `> 1.5` = push-dominant · `< 0.67` = pull-dominant · `null` = insufficient data.

### Double progression (per exercise)
- `reps < 8` → +1 rep, same weight.
- `reps = 8` → increases weight (+2.5 kg upper body / +5 kg lower body) and resets to 5 reps.

### Coaching tip (`application/ports.py` + `infrastructure/ai/gemini_coach.py`)
Only **10%** of the time is Gemini actually called (`_AI_TIP_PROBABILITY = 0.1`) — the rest comes from a static pool. Any Gemini failure or timeout also falls back to the pool, so `coachingTip` is never empty. The Gemini call is bounded to 15s with a `ThreadPoolExecutor` because Google's SDK doesn't reliably honor its own `timeout` parameter in gRPC's internal retry — without this hard limit, a broken connection could hang the (single-threaded) RabbitMQ consumer indefinitely.

## Messages

### Input — `workout_created_queue`

```json
{
  "workoutId": "6884f1a2c3...",
  "userId": "uuid-from-postgres",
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

> `recentWorkouts` is attached by `workout-service` before publishing — the user's last 8 sessions with their historical 1RM. This lets this worker calculate trends without needing a database.

### Output — `analytics_completed_queue`

```json
{
  "workoutId": "6884f1a2c3...",
  "userId": "uuid-from-postgres",
  "estimatedOneRepMax":         { "Squat": 166.7, "Deadlift": 183.6 },
  "weeklyVolumeChange":         12.5,
  "wilksScore":                 312.4,
  "plateauDetected":            { "Squat": false, "Deadlift": false },
  "injuryRiskFlag":             false,
  "pushPullRatio":              1.2,
  "progressionRecommendations": { "Squat": "4×6 @ 140 kg  (+1 rep)", "Deadlift": "3×4 @ 160 kg  (+1 rep)" },
  "achievedMilestones":         ["New Deadlift PR: 183.6 kg (previous: 178.0 kg)"],
  "coachingTip":                "Great session, your Deadlift is on a streak..."
}
```

> `workoutId` is returned unchanged — `workout-service` uses it for the `findByIdAndUpdate` in MongoDB.

## Fundamental rule

This worker **never** connects to MongoDB or PostgreSQL. If at some point it seems to need to, that's a sign that a field is missing from the event payload, not that data isolation should be broken.

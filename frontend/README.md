# Reps.io — Frontend

Angular 17 with **standalone components**, **signals**, and **Angular Material**. It talks to `workout-service` (port 3000) and `user-service` (port 3001) exclusively via relative routes — nginx (or `proxy.conf.json` in development) resolves the routing, so the code never hardcodes a port.

## Commands

```bash
npm start                              # dev server at http://localhost:4200 (uses proxy.conf.json)
ng build --configuration production
ng test
ng lint
ng generate component path/to/name --standalone
ng run frontend:storybook              # Storybook at http://localhost:6006 (isolated component preview)
ng run frontend:build-storybook        # static Storybook build (storybook-static/)
```

## Routing without hardcoding hosts

`proxy.conf.json` (dev) and the container's `nginx.conf` (prod) do exactly the same thing:

| Route            | Destination                  |
|------------------|---------------------------|
| `/auth`, `/users`| `user-service:3001`       |
| `/workouts`, `/exercises` | `workout-service:3000` |
| everything else    | Angular SPA (`index.html`)|

## Styling: Angular Material

The whole design system uses Angular Material components (`mat-card`, `mat-form-field`, `mat-select`, `mat-button`, `mat-sidenav`, `mat-toolbar`, `mat-nav-list`, `mat-icon`) with a custom brand palette defined in `src/styles.scss` (`$repsio-blue` / `$repsio-orange`, generated from the `--primary #2563eb` / `--accent #f97316` variables) instead of Material's default indigo/pink. Typography is forced to Inter via `mat.define-typography-config()`.

The only truly custom piece of CSS is the coaching tip bubble on the dashboard (`.coaching-tip`, shaped like a speech cloud) — Material has no equivalent component.

## Storybook — isolated component preview

Every component in `features/` has its `*.stories.ts` next to the component (not in a separate folder), with its dependencies (`AuthService`, `WorkoutService`, `ExerciseService`, `Router`) mocked via `moduleMetadata` — so the UI can be mocked up and tested without the backend running and without logging in every time.

```bash
ng run frontend:storybook   # http://localhost:6006
```

**Configuration notes:**
- `compodoc: false` in `angular.json` (`storybook`/`build-storybook` targets) — Storybook's automatic docgen integration for Angular uses `@compodoc/compodoc`, which in this project hits an ESM/CJS interop issue (`ERR_REQUIRE_ESM` in its `uuid` dependency) for this combination of Node/npm versions. Storybook controls still work normally — only the auto-generated props table from TypeScript reflection is lost; if a prop needs documenting, it's declared manually via `argTypes` in the story.
- `.storybook/preview.ts` provides `provideAnimations()` globally — every component uses Angular Material, which relies on real animations for ripples, `mat-select` overlays, and dialog transitions.
- Stories that indirectly depend on `HttpClient` (through `AuthService`/`WorkoutService`/`ExerciseService`) never call the real backend — each dependency is replaced by a plain object via `{ provide: Service, useValue: {...} }`, returning observables (`of(...)`) with sample data.

## Authentication

- `core/services/auth.service.ts` — `login()`, `register()`, `getProfile()`, `updateProfile()`, `logout()`. Persists `accessToken` and the `User` object in `localStorage`, exposed as the `currentUser` signal.
- `core/interceptors/auth.interceptor.ts` — automatically attaches `Authorization: Bearer <token>` to **all** outgoing HTTP requests.
- `core/guards/auth.guard.ts` — protects every route except `/login`.

## Structure

```
src/app/
├── core/
│   ├── models/
│   │   ├── user.model.ts        # User, UpdateProfilePayload, AuthResponse, LoginPayload, RegisterPayload
│   │   ├── workout.model.ts     # Workout, WorkoutSet, WorkoutAnalytics, CreateWorkoutPayload
│   │   └── exercise.model.ts    # Exercise, MUSCLE_GROUPS
│   ├── services/
│   │   ├── auth.service.ts      # Single access point to HttpClient for auth/profile
│   │   ├── workout.service.ts   # Single access point to HttpClient for workouts
│   │   └── exercise.service.ts  # Single access point to HttpClient for exercises
│   ├── guards/
│   │   └── auth.guard.ts
│   └── interceptors/
│       └── auth.interceptor.ts
├── features/
│   ├── auth/                    # Login + registration (toggle in a single form)
│   ├── layout/                  # mat-sidenav + mat-toolbar — shell for the whole authenticated app
│   ├── dashboard/                # Workout history + analytics panel + coaching tip
│   ├── workout-form/             # Reactive form to log a session
│   └── profile/                  # Profile form (name, gender, age, weight, height, favorite exercise, country, gym)
└── app.routes.ts                 # Lazy-loaded routes, all but /login behind authGuard
```

## Routes

| Route          | Component            | Auth | Description                                 |
|----------------|------------------------|------|-----------------------------------------------|
| `/`            | —                      | —    | Redirects to `/login`                           |
| `/login`       | `LoginComponent`       | —    | Login and registration                              |
| `/dashboard`   | `DashboardComponent`   | JWT  | History + analytics + coaching tip          |
| `/log`         | `WorkoutFormComponent` | JWT  | Log a new session                        |
| `/profile`     | `ProfileComponent`     | JWT  | View/edit profile — accessible from the avatar |

## Conventions

- **Standalone components** only — no `NgModule`.
- Components never inject `HttpClient` directly; they only use services from `core/services/`.
- Local state with `signal()` and `computed()`; no `BehaviorSubject` for simple cases.
- Routes use `loadComponent` for automatic code splitting.
- Reactive forms (`ReactiveFormsModule`), with `FormArray` for the dynamic exercise list in `workout-form`.

## Data model

```typescript
interface Workout {
  _id?: string;
  userId: string;
  date: string;           // YYYY-MM-DD
  bodyWeight: number;     // kg
  workout: WorkoutSet[];
  analytics?: WorkoutAnalytics;
}

interface WorkoutSet {
  exercise: string;
  sets: number;
  reps: number;
  weight: number;         // kg
}

interface WorkoutAnalytics {
  estimatedOneRepMax: Record<string, number>;
  weeklyVolumeChange: number;
  wilksScore: number | null;
  plateauDetected: Record<string, boolean>;
  injuryRiskFlag: boolean;
  pushPullRatio: number | null;
  progressionRecommendations: Record<string, string>;
  achievedMilestones: string[];
  coachingTip: string;
}

interface User {
  id: string;
  email: string;
  username: string;
  displayName?: string;
  firstName?: string;
  lastName?: string;
  gender?: string;
  age?: number;
  weight?: number;
  height?: number;
  favoriteExercise?: string;
  country?: string;
  gym?: string;
}
```

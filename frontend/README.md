# Reps.io — Frontend

Angular 17 con **standalone components**, **signals** y **Angular Material**. Se comunica con `workout-service` (puerto 3000) y `user-service` (puerto 3001) exclusivamente vía rutas relativas — nginx (o `proxy.conf.json` en desarrollo) resuelve el enrutamiento, así que el código nunca hardcodea un puerto.

## Comandos

```bash
npm start                              # dev server en http://localhost:4200 (usa proxy.conf.json)
ng build --configuration production
ng test
ng lint
ng generate component path/to/name --standalone
ng run frontend:storybook              # Storybook en http://localhost:6006 (preview aislado de componentes)
ng run frontend:build-storybook        # build estático de Storybook (storybook-static/)
```

## Enrutamiento sin hardcodear hosts

`proxy.conf.json` (dev) y el `nginx.conf` del contenedor (prod) hacen exactamente lo mismo:

| Ruta            | Destino                  |
|------------------|---------------------------|
| `/auth`, `/users`| `user-service:3001`       |
| `/workouts`, `/exercises` | `workout-service:3000` |
| todo lo demás    | Angular SPA (`index.html`)|

## Estilos: Angular Material

Todo el sistema de diseño usa componentes de Angular Material (`mat-card`, `mat-form-field`, `mat-select`, `mat-button`, `mat-sidenav`, `mat-toolbar`, `mat-nav-list`, `mat-icon`) con una paleta de marca custom definida en `src/styles.scss` (`$repsio-blue` / `$repsio-orange`, generada a partir de las variables `--primary #2563eb` / `--accent #f97316`) en vez del indigo/pink por defecto de Material. Tipografía forzada a Inter vía `mat.define-typography-config()`.

La única pieza de CSS verdaderamente custom es la burbuja de coaching tip en el dashboard (`.coaching-tip`, con forma de nube de diálogo) — Material no tiene un componente equivalente.

## Storybook — preview de componentes aislados

Cada componente de `features/` tiene su `*.stories.ts` junto al componente (no en una carpeta separada), con las dependencias (`AuthService`, `WorkoutService`, `ExerciseService`, `Router`) mockeadas vía `moduleMetadata` — así se puede maquetar y probar la UI sin backend corriendo y sin loguearse cada vez.

```bash
ng run frontend:storybook   # http://localhost:6006
```

**Notas de configuración:**
- `compodoc: false` en `angular.json` (targets `storybook`/`build-storybook`) — la integración de docgen automático de Storybook con Angular usa `@compodoc/compodoc`, que en este proyecto choca con un problema de interoperabilidad ESM/CJS (`ERR_REQUIRE_ESM` en su dependencia `uuid`) para esta combinación de versiones de Node/npm. Los controles de Storybook siguen funcionando normal — solo se pierde la tabla de props autogenerada por reflexión de TypeScript; si hace falta documentar una prop, se declara manualmente vía `argTypes` en el story.
- `.storybook/preview.ts` provee `provideAnimations()` globalmente — todos los componentes usan Angular Material, que depende de animaciones reales para ripples, overlays de `mat-select` y transiciones de diálogo.
- Los stories que dependen de `HttpClient` indirectamente (a través de `AuthService`/`WorkoutService`/`ExerciseService`) nunca llaman al backend real — cada dependencia se reemplaza por un objeto plano vía `{ provide: Servicio, useValue: {...} }`, devolviendo observables (`of(...)`) con datos de ejemplo.

## Autenticación

- `core/services/auth.service.ts` — `login()`, `register()`, `getProfile()`, `updateProfile()`, `logout()`. Persiste `accessToken` y el objeto `User` en `localStorage`, expuestos como signal `currentUser`.
- `core/interceptors/auth.interceptor.ts` — adjunta `Authorization: Bearer <token>` a **todas** las peticiones HTTP salientes automáticamente.
- `core/guards/auth.guard.ts` — protege todas las rutas excepto `/login`.

## Estructura

```
src/app/
├── core/
│   ├── models/
│   │   ├── user.model.ts        # User, UpdateProfilePayload, AuthResponse, LoginPayload, RegisterPayload
│   │   ├── workout.model.ts     # Workout, WorkoutSet, WorkoutAnalytics, CreateWorkoutPayload
│   │   └── exercise.model.ts    # Exercise, MUSCLE_GROUPS
│   ├── services/
│   │   ├── auth.service.ts      # Único punto de acceso a HttpClient para auth/perfil
│   │   ├── workout.service.ts   # Único punto de acceso a HttpClient para workouts
│   │   └── exercise.service.ts  # Único punto de acceso a HttpClient para ejercicios
│   ├── guards/
│   │   └── auth.guard.ts
│   └── interceptors/
│       └── auth.interceptor.ts
├── features/
│   ├── auth/                    # Login + registro (toggle en un mismo formulario)
│   ├── layout/                  # mat-sidenav + mat-toolbar — shell de toda la app autenticada
│   ├── dashboard/                # Historial de workouts + panel de analytics + coaching tip
│   ├── workout-form/             # Formulario reactivo para registrar sesión
│   └── profile/                  # Formulario de perfil (nombre, sexo, edad, peso, altura, ejercicio favorito, país, gimnasio)
└── app.routes.ts                 # Rutas lazy-loaded, todas menos /login detrás de authGuard
```

## Rutas

| Ruta          | Componente            | Auth | Descripción                                 |
|----------------|------------------------|------|-----------------------------------------------|
| `/`            | —                      | —    | Redirige a `/login`                           |
| `/login`       | `LoginComponent`       | —    | Login y registro                              |
| `/dashboard`   | `DashboardComponent`   | JWT  | Historial + analytics + coaching tip          |
| `/log`         | `WorkoutFormComponent` | JWT  | Registrar nueva sesión                        |
| `/profile`     | `ProfileComponent`     | JWT  | Ver/editar perfil — accesible desde el avatar |

## Convenciones

- **Standalone components** únicamente — no hay `NgModule`.
- Los componentes nunca inyectan `HttpClient` directamente; solo usan servicios de `core/services/`.
- Estado local con `signal()` y `computed()`; sin `BehaviorSubject` para casos simples.
- Rutas con `loadComponent` para code splitting automático.
- Formularios reactivos (`ReactiveFormsModule`), con `FormArray` para la lista dinámica de ejercicios en `workout-form`.

## Modelo de datos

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

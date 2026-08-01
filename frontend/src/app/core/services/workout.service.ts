import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CreateWorkoutPayload, Workout } from '../models/workout.model';

@Injectable({ providedIn: 'root' })
export class WorkoutService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/workouts`;

  logWorkout(payload: CreateWorkoutPayload): Observable<Workout> {
    return this.http.post<Workout>(this.base, payload);
  }

  getWorkouts(userId: string): Observable<Workout[]> {
    return this.http.get<Workout[]>(`${this.base}/${userId}`);
  }
}

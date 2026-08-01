import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { WorkoutService } from '../../core/services/workout.service';
import { AuthService } from '../../core/services/auth.service';
import { Workout } from '../../core/models/workout.model';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, MatCardModule, MatButtonModule],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  private workoutService = inject(WorkoutService);
  private authService    = inject(AuthService);

  workouts = signal<Workout[]>([]);
  loading  = signal(true);
  error    = signal<string | null>(null);

  userName = computed(() => {
    const u = this.authService.currentUser();
    return u?.displayName || u?.username || 'Atleta';
  });

  totalWorkouts = computed(() => this.workouts().length);

  lastSession = computed(() => {
    const w = this.workouts()[0];
    return w ? this.formatDate(w.date) : '—';
  });

  bestOrm = computed<{ exercise: string; value: number } | null>(() => {
    let best = 0;
    let bestEx = '';
    for (const w of this.workouts()) {
      const orm = w.analytics?.estimatedOneRepMax;
      if (!orm) continue;
      for (const [ex, val] of Object.entries(orm)) {
        if (val > best) { best = val; bestEx = ex; }
      }
    }
    return best > 0 ? { exercise: bestEx, value: best } : null;
  });

  ngOnInit(): void {
    const userId = this.authService.currentUser()?.id;
    if (!userId) { this.loading.set(false); return; }

    this.workoutService.getWorkouts(userId).subscribe({
      next: (data) => { this.workouts.set(data); this.loading.set(false); },
      error: (err) => { this.error.set(err.message ?? 'Error al cargar.'); this.loading.set(false); },
    });
  }

  formatDate(dateStr: string): string {
    return new Date(dateStr + 'T00:00:00').toLocaleDateString('es-ES', {
      weekday: 'short', day: 'numeric', month: 'short',
    });
  }

  hasKeys(obj: Record<string, unknown>): boolean {
    return obj != null && Object.keys(obj).length > 0;
  }
}

import { Component, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { WorkoutService } from '../../core/services/workout.service';
import { AuthService } from '../../core/services/auth.service';
import { ExerciseService } from '../../core/services/exercise.service';
import { Exercise, MUSCLE_GROUPS } from '../../core/models/exercise.model';
import { CreateWorkoutPayload, WorkoutSet } from '../../core/models/workout.model';

@Component({
  selector: 'app-workout-form',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule,
    MatCardModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule, MatIconModule,
  ],
  templateUrl: './workout-form.component.html',
  styleUrl: './workout-form.component.scss',
})
export class WorkoutFormComponent implements OnInit {
  private fb              = inject(FormBuilder);
  private workoutService  = inject(WorkoutService);
  private exerciseService = inject(ExerciseService);
  private authService     = inject(AuthService);
  private router          = inject(Router);

  submitting  = signal(false);
  error       = signal<string | null>(null);
  exercises   = signal<Exercise[]>([]);
  rowGroups   = signal<string[]>(['']);

  readonly MUSCLE_GROUPS = MUSCLE_GROUPS;
  readonly today = new Date().toLocaleDateString('es-ES', {
    weekday: 'long', day: 'numeric', month: 'long',
  });

  form = this.fb.group({
    bodyWeight: [null as number | null, [Validators.required, Validators.min(1)]],
    sets: this.fb.array([this.createSetGroup()]),
  });

  get setsArray(): FormArray { return this.form.get('sets') as FormArray; }

  ngOnInit(): void {
    this.exerciseService.getAll().subscribe(data => this.exercises.set(data));
  }

  exercisesForRow(idx: number): Exercise[] {
    const group = this.rowGroups()[idx];
    return group ? this.exercises().filter(e => e.muscleGroup === group) : [];
  }

  setRowGroup(idx: number, group: string): void {
    this.rowGroups.update(gs => gs.map((g, i) => (i === idx ? group : g)));
    (this.setsArray.at(idx) as FormGroup).get('exercise')?.setValue('');
  }

  createSetGroup(): FormGroup {
    return this.fb.group({
      exercise: ['', Validators.required],
      sets:     [null as number | null, [Validators.required, Validators.min(1)]],
      reps:     [null as number | null, [Validators.required, Validators.min(1)]],
      weight:   [null as number | null, [Validators.required, Validators.min(0)]],
    });
  }

  addExercise(): void {
    this.setsArray.push(this.createSetGroup());
    this.rowGroups.update(gs => [...gs, '']);
  }

  removeExercise(index: number): void {
    if (this.setsArray.length > 1) {
      this.setsArray.removeAt(index);
      this.rowGroups.update(gs => gs.filter((_, i) => i !== index));
    }
  }

  submit(): void {
    if (this.form.invalid) return;
    this.submitting.set(true);
    this.error.set(null);

    const payload: CreateWorkoutPayload = {
      userId:     this.authService.currentUser()?.id ?? '',
      date:       new Date().toISOString().split('T')[0],
      bodyWeight: this.form.value.bodyWeight!,
      workout:    this.form.value.sets as WorkoutSet[],
    };

    this.workoutService.logWorkout(payload).subscribe({
      next: () => this.router.navigate(['/dashboard']),
      error: (err) => {
        this.error.set(err.message ?? 'Error al guardar el entrenamiento.');
        this.submitting.set(false);
      },
    });
  }
}

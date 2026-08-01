import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { AuthService } from '../../core/services/auth.service';
import { ExerciseService } from '../../core/services/exercise.service';
import { UpdateProfilePayload } from '../../core/models/user.model';
import { Exercise } from '../../core/models/exercise.model';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule,
    MatCardModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule,
  ],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.scss',
})
export class ProfileComponent implements OnInit {
  private fb              = inject(FormBuilder);
  private authService     = inject(AuthService);
  private exerciseService = inject(ExerciseService);

  loading    = signal(true);
  saving     = signal(false);
  error      = signal<string | null>(null);
  saved      = signal(false);
  exercises  = signal<Exercise[]>([]);

  readonly GENDERS = [
    { value: 'masculino', label: 'Masculino' },
    { value: 'femenino', label: 'Femenino' },
    { value: 'otro', label: 'Otro' },
  ];

  form = this.fb.group({
    firstName:        [''],
    lastName:         [''],
    gender:           [''],
    age:              [null as number | null, [Validators.min(0), Validators.max(120)]],
    weight:           [null as number | null, [Validators.min(0)]],
    height:           [null as number | null, [Validators.min(0)]],
    favoriteExercise: [''],
    country:          [''],
    gym:              [''],
  });

  ngOnInit(): void {
    this.exerciseService.getAll().subscribe(data => this.exercises.set(data));

    this.authService.getProfile().subscribe({
      next: (user) => {
        this.form.patchValue({
          firstName:        user.firstName ?? '',
          lastName:         user.lastName ?? '',
          gender:           user.gender ?? '',
          age:              user.age ?? null,
          weight:           user.weight ?? null,
          height:           user.height ?? null,
          favoriteExercise: user.favoriteExercise ?? '',
          country:          user.country ?? '',
          gym:              user.gym ?? '',
        });
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err.message ?? 'No se pudo cargar el perfil.');
        this.loading.set(false);
      },
    });
  }

  submit(): void {
    if (this.form.invalid) return;
    this.saving.set(true);
    this.error.set(null);
    this.saved.set(false);

    const payload: UpdateProfilePayload = {
      firstName:        this.form.value.firstName || undefined,
      lastName:         this.form.value.lastName || undefined,
      gender:           this.form.value.gender || undefined,
      age:              this.form.value.age ?? undefined,
      weight:           this.form.value.weight ?? undefined,
      height:           this.form.value.height ?? undefined,
      favoriteExercise: this.form.value.favoriteExercise || undefined,
      country:          this.form.value.country || undefined,
      gym:              this.form.value.gym || undefined,
    };

    this.authService.updateProfile(payload).subscribe({
      next: () => {
        this.saving.set(false);
        this.saved.set(true);
      },
      error: (err) => {
        this.error.set(err.message ?? 'No se pudo guardar el perfil.');
        this.saving.set(false);
      },
    });
  }
}

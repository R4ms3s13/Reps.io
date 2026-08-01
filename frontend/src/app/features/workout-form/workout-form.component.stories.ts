import type { Meta, StoryObj } from '@storybook/angular';
import { applicationConfig } from '@storybook/angular';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { provideRouter } from '@angular/router';
import { WorkoutFormComponent } from './workout-form.component';
import { ExerciseService } from '../../core/services/exercise.service';
import { WorkoutService } from '../../core/services/workout.service';
import { AuthService } from '../../core/services/auth.service';
import { Exercise } from '../../core/models/exercise.model';
import { User } from '../../core/models/user.model';

const sampleExercises: Exercise[] = [
  { _id: 'e1', name: 'Bench Press', muscleGroup: 'pecho' },
  { _id: 'e2', name: 'Sentadilla', muscleGroup: 'pierna' },
  { _id: 'e3', name: 'Peso Muerto', muscleGroup: 'espalda' },
  { _id: 'e4', name: 'Press Militar Estricto', muscleGroup: 'hombros' },
];

const mockUser: User = { id: '1', email: 'ramses@repsio.dev', username: 'ramsesM', displayName: 'Ramses' };

const meta: Meta<WorkoutFormComponent> = {
  title: 'Workout/WorkoutFormComponent',
  component: WorkoutFormComponent,
  decorators: [
    applicationConfig({
      providers: [
        provideRouter([]),
        { provide: ExerciseService, useValue: { getAll: () => of(sampleExercises) } as Partial<ExerciseService> },
        { provide: WorkoutService, useValue: { logWorkout: () => of({} as any) } as Partial<WorkoutService> },
        { provide: AuthService, useValue: { currentUser: signal<User | null>(mockUser) } as Partial<AuthService> },
      ],
    }),
  ],
};
export default meta;

type Story = StoryObj<WorkoutFormComponent>;

export const Default: Story = {};

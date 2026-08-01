import type { Meta, StoryObj } from '@storybook/angular';
import { applicationConfig } from '@storybook/angular';
import { signal } from '@angular/core';
import { of, NEVER } from 'rxjs';
import { provideRouter } from '@angular/router';
import { DashboardComponent } from './dashboard.component';
import { WorkoutService } from '../../core/services/workout.service';
import { AuthService } from '../../core/services/auth.service';
import { Workout } from '../../core/models/workout.model';
import { User } from '../../core/models/user.model';

const mockUser: User = { id: '1', email: 'ramses@repsio.dev', username: 'ramsesM', displayName: 'Ramses' };

const sampleWorkouts: Workout[] = [
  {
    _id: 'w1',
    userId: '1',
    date: '2026-08-01',
    bodyWeight: 82,
    workout: [{ exercise: 'Bench Press', sets: 4, reps: 6, weight: 105 }],
    analytics: {
      estimatedOneRepMax: { 'Bench Press': 126 },
      weeklyVolumeChange: -11.9,
      wilksScore: null,
      plateauDetected: { 'Bench Press': false },
      injuryRiskFlag: false,
      pushPullRatio: null,
      progressionRecommendations: { 'Bench Press': '4×7 @ 105 kg  (+1 rep)' },
      achievedMilestones: ['New Bench Press PR: 126 kg'],
      coachingTip: 'Registra tus series y repeticiones cada sesión — lo que no se mide, no se puede mejorar con precisión.',
    },
  },
  {
    _id: 'w2',
    userId: '1',
    date: '2026-07-23',
    bodyWeight: 82.5,
    workout: [
      { exercise: 'Bench Press', sets: 4, reps: 8, weight: 100 },
      { exercise: 'Búlgaras', sets: 4, reps: 8, weight: 20 },
    ],
  },
];

function withMocks(getWorkouts: WorkoutService['getWorkouts']) {
  return applicationConfig({
    providers: [
      provideRouter([]),
      { provide: AuthService, useValue: { currentUser: signal<User | null>(mockUser) } as Partial<AuthService> },
      { provide: WorkoutService, useValue: { getWorkouts } as Partial<WorkoutService> },
    ],
  });
}

const meta: Meta<DashboardComponent> = {
  title: 'Dashboard/DashboardComponent',
  component: DashboardComponent,
};
export default meta;

type Story = StoryObj<DashboardComponent>;

export const WithData: Story = {
  decorators: [withMocks(() => of(sampleWorkouts))],
};

export const Empty: Story = {
  decorators: [withMocks(() => of([]))],
};

export const Loading: Story = {
  decorators: [withMocks(() => NEVER)],
};

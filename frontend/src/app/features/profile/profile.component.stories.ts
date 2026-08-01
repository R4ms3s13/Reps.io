import type { Meta, StoryObj } from '@storybook/angular';
import { moduleMetadata } from '@storybook/angular';
import { of } from 'rxjs';
import { ProfileComponent } from './profile.component';
import { AuthService } from '../../core/services/auth.service';
import { ExerciseService } from '../../core/services/exercise.service';
import { Exercise } from '../../core/models/exercise.model';
import { User } from '../../core/models/user.model';

const sampleExercises: Exercise[] = [
  { _id: 'e1', name: 'Bench Press', muscleGroup: 'pecho' },
  { _id: 'e2', name: 'Sentadilla', muscleGroup: 'pierna' },
  { _id: 'e3', name: 'Peso Muerto', muscleGroup: 'espalda' },
];

const filledProfile: User = {
  id: '1',
  email: 'ramses@repsio.dev',
  username: 'ramsesM',
  displayName: 'Ramses',
  firstName: 'Ramses',
  lastName: 'Medina',
  gender: 'masculino',
  age: 28,
  weight: 82,
  height: 178,
  favoriteExercise: 'Bench Press',
  country: 'México',
  gym: 'Smart Fit',
};

function withMocks(profile: User) {
  return moduleMetadata({
    providers: [
      { provide: ExerciseService, useValue: { getAll: () => of(sampleExercises) } as Partial<ExerciseService> },
      {
        provide: AuthService,
        useValue: {
          getProfile: () => of(profile),
          updateProfile: () => of(profile),
        } as Partial<AuthService>,
      },
    ],
  });
}

const meta: Meta<ProfileComponent> = {
  title: 'Profile/ProfileComponent',
  component: ProfileComponent,
};
export default meta;

type Story = StoryObj<ProfileComponent>;

export const Filled: Story = {
  decorators: [withMocks(filledProfile)],
};

export const Empty: Story = {
  decorators: [withMocks({ id: '1', email: 'nuevo@repsio.dev', username: 'nuevo' })],
};

import type { Meta, StoryObj } from '@storybook/angular';
import { applicationConfig } from '@storybook/angular';
import { of } from 'rxjs';
import { provideRouter } from '@angular/router';
import { LoginComponent } from './login.component';
import { AuthService } from '../../core/services/auth.service';

const mockAuthService: Partial<AuthService> = {
  login: () => of({ user: { id: '1', email: 'demo@repsio.dev', username: 'demo' }, accessToken: 'fake-token' }),
  register: () => of({ user: { id: '1', email: 'demo@repsio.dev', username: 'demo' }, accessToken: 'fake-token' }),
};

const meta: Meta<LoginComponent> = {
  title: 'Auth/LoginComponent',
  component: LoginComponent,
  decorators: [
    applicationConfig({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: mockAuthService },
      ],
    }),
  ],
};
export default meta;

type Story = StoryObj<LoginComponent>;

export const LoginMode: Story = {};

export const RegisterMode: Story = {
  play: async ({ canvasElement }) => {
    const toggleBtn = canvasElement.querySelector('.auth-switch button') as HTMLButtonElement | null;
    toggleBtn?.click();
  },
};

import type { Meta, StoryObj } from '@storybook/angular';
import { applicationConfig } from '@storybook/angular';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { LayoutComponent } from './layout.component';
import { AuthService } from '../../core/services/auth.service';
import { User } from '../../core/models/user.model';

const mockUser: User = {
  id: '1',
  email: 'ramses@repsio.dev',
  username: 'ramsesM',
  displayName: 'Ramses',
};

const mockAuthService: Partial<AuthService> = {
  currentUser: signal<User | null>(mockUser),
  logout: () => {},
};

const meta: Meta<LayoutComponent> = {
  title: 'Layout/LayoutComponent',
  component: LayoutComponent,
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

type Story = StoryObj<LayoutComponent>;

export const Closed: Story = {};

export const DrawerOpen: Story = {
  play: async ({ canvasElement }) => {
    const menuBtn = canvasElement.querySelector('button[aria-label="Menu"]') as HTMLButtonElement | null;
    menuBtn?.click();
  },
};

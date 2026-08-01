import type { Meta, StoryObj } from '@storybook/angular';
import { moduleMetadata } from '@storybook/angular';
import { Component, Input, inject } from '@angular/core';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { ModalErrorComponent } from './modal-error.component';

/**
 * `MatDialog.open()` is what wraps a component in the actual dialog chrome
 * (backdrop, centering, elevation, rounded card) — rendering
 * `ModalErrorComponent` directly (Storybook's default) skips all of that
 * and shows only the raw, unstyled template. This host triggers a real
 * dialog open so the story matches what users actually see.
 */
@Component({
  selector: 'story-modal-error-host',
  standalone: true,
  imports: [MatButtonModule, MatDialogModule],
  template: `<button mat-raised-button color="primary" (click)="open()">Mostrar error</button>`,
})
class ModalErrorHostComponent {
  private dialog = inject(MatDialog);
  @Input() message = 'Correo o contraseña incorrectos.';

  open(): void {
    this.dialog.open(ModalErrorComponent, { data: { message: this.message } });
  }
}

const meta: Meta<ModalErrorHostComponent> = {
  title: 'Shared/ModalErrorComponent',
  component: ModalErrorHostComponent,
  decorators: [moduleMetadata({ imports: [MatDialogModule] })],
  args: {
    message: 'Correo o contraseña incorrectos.',
  },
};
export default meta;

type Story = StoryObj<ModalErrorHostComponent>;

export const WrongCredentials: Story = {
  play: async ({ canvasElement }) => {
    (canvasElement.querySelector('button') as HTMLButtonElement | null)?.click();
  },
};

export const ConnectionError: Story = {
  args: {
    message: 'No se pudo conectar con el servidor. Verifica tu conexión a internet e intenta de nuevo.',
  },
  play: async ({ canvasElement }) => {
    (canvasElement.querySelector('button') as HTMLButtonElement | null)?.click();
  },
};

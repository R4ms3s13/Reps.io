import { Component, inject, signal, computed } from '@angular/core';
import {
  MatDialogActions,
  MatDialogClose,
  MatDialogContent,
  MatDialogRef,
  MAT_DIALOG_DATA,
  MatDialogTitle,
} from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-modal-error',
  standalone: true,
  imports: [
    MatButtonModule,
    MatIconModule,
    MatDialogTitle,
    MatDialogContent,
    MatDialogActions,
    MatDialogClose,
  ],
  templateUrl: './modal-error.component.html',
  styleUrl: './modal-error.component.scss'
})
export class ModalErrorComponent {
  readonly dialogRef = inject(MatDialogRef<ModalErrorComponent>);
  private readonly data = inject<{ message: string }>(MAT_DIALOG_DATA);
  readonly errorDescription = signal<string>(this.data?.message || 'Error desconocido');

  setDescription(description: string) {
    this.errorDescription.set(description);
  }

  closeModal(): void {
    this.dialogRef.close();
  }
}

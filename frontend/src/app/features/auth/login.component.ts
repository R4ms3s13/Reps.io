import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDialog } from "@angular/material/dialog";
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../core/services/auth.service';
import { ModalErrorComponent } from '../modal-error/modal-error.component';

type Mode = 'login' | 'register';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule,
    MatFormFieldModule, MatInputModule, MatButtonModule, MatProgressSpinnerModule,
  ],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  private fb      = inject(FormBuilder);
  private auth    = inject(AuthService);
  private router  = inject(Router);
  private dialog  = inject(MatDialog);

  mode        = signal<Mode>('login');
  loading     = signal(false);
  inlineError = signal<string | null>(null);

  form = this.fb.group({
    email:       ['', [Validators.required, Validators.email]],
    username:    ['', Validators.minLength(3)],
    password:    ['', [Validators.required, Validators.minLength(8)]],
    displayName: [''],
  });

  get isRegister() { return this.mode() === 'register'; }

  toggle(): void {
    this.mode.set(this.isRegister ? 'login' : 'register');
    this.inlineError.set(null);
    this.form.reset();
  }

  submit(): void {
    if (this.form.invalid) return;
    this.loading.set(true);
    this.inlineError.set(null);

    const { email, password, username, displayName } = this.form.value;

    const obs$ = this.isRegister
      ? this.auth.register({ email: email!, username: username!, password: password!, displayName: displayName ?? undefined })
      : this.auth.login({ email: email!, password: password! });

    obs$.subscribe({
      next: () => this.router.navigate(['/dashboard']),
      error: (err: HttpErrorResponse) => {
        this.loading.set(false);
        this.handleError(err);
      },
    });
  }

  /**
   * Credenciales incorrectas son un error de input común y esperado — se
   * muestra inline, sin interrumpir el flujo con un modal. Todo lo demás
   * (sin conexión, rate limit / cuenta bloqueada, errores inesperados del
   * servidor) es una condición excepcional que sí amerita interrumpir con
   * un modal, porque el usuario no puede "simplemente corregir" el campo.
   */
  private handleError(err: HttpErrorResponse): void {
    if (err.status === 401) {
      this.inlineError.set('Correo o contraseña incorrectos.');
      return;
    }

    if (err.status === 0) {
      this.showErrorModal('No se pudo conectar con el servidor. Verifica tu conexión a internet e intenta de nuevo.');
      return;
    }

    if (err.status === 429) {
      this.showErrorModal('Demasiados intentos. Espera un momento antes de volver a intentarlo.');
      return;
    }

    this.showErrorModal(err.error?.message ?? 'Algo salió mal. Intenta de nuevo.');
  }

  private showErrorModal(message: string): void {
    this.dialog.open(ModalErrorComponent, { data: { message } });
  }
}

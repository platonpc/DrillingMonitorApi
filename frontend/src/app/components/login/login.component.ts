import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { apiError } from '../../services/api.service';
import { MATERIAL_IMPORTS } from '../../material';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, ...MATERIAL_IMPORTS],
  template: `
    <div class="login-page">
      <mat-card class="login-card">
        <div class="title">
          <svg viewBox="0 0 64 64" width="44" height="44" aria-hidden="true">
            <circle cx="32" cy="32" r="30" fill="#0d47a1"/>
            <path d="M32 8c-7 9-11 16-11 23a11 11 0 0 0 22 0c0-7-4-14-11-23z" fill="#4fc3f7"/>
            <path d="M22 50h20M27 44h10M32 36v14" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/>
            <path d="M14 54h36" stroke="#ffca28" stroke-width="4" stroke-linecap="round"/>
          </svg>
          <div>
            <h2>Drilling Monitor</h2>
            <div class="muted">Мониторинг режимных параметров бурения</div>
          </div>
        </div>

        @if (error()) {
          <div class="error-box">{{ error() }}</div>
        }

        <form [formGroup]="form" (ngSubmit)="submit()">
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Логин</mat-label>
            <input matInput formControlName="login" autocomplete="username" placeholder="user или admin" />
            @if (form.controls.login.touched && form.controls.login.hasError('required')) {
              <mat-error>Введите логин</mat-error>
            }
            @if (form.controls.login.touched && form.controls.login.hasError('minlength')) {
              <mat-error>Минимум 2 символа</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Пароль</mat-label>
            <input matInput [type]="hide() ? 'password' : 'text'" formControlName="password" autocomplete="current-password" />
            <button mat-icon-button matSuffix type="button" (click)="hide.set(!hide())" tabindex="-1" title="Показать пароль">
              <mat-icon>{{ hide() ? 'visibility' : 'visibility_off' }}</mat-icon>
            </button>
            @if (form.controls.password.touched && form.controls.password.hasError('required')) {
              <mat-error>Введите пароль</mat-error>
            }
            @if (form.controls.password.touched && form.controls.password.hasError('minlength')) {
              <mat-error>Минимум 2 символа</mat-error>
            }
          </mat-form-field>

          <button mat-flat-button color="primary" type="submit" class="full-width submit" [disabled]="loading()">
            {{ loading() ? 'Вход…' : 'Войти' }}
          </button>
        </form>

        <p class="muted hint">Тестовые аккаунты: <b>user / user</b> — просмотр, <b>admin / admin</b> — редактирование.</p>
      </mat-card>
    </div>
  `,
  styles: [`
    .login-page { display: flex; justify-content: center; padding: 40px 12px; }
    .login-card { width: min(430px, 100%); padding: 24px; }
    .title { display: flex; gap: 12px; align-items: center; margin-bottom: 16px; }
    .title h2 { margin: 0; }
    .full-width { width: 100%; }
    .submit { margin-top: 8px; padding: 22px 0; }
    .hint { margin: 16px 0 0; text-align: center; }
  `]
})
export class LoginComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly error = signal('');
  readonly hide = signal(true);

  readonly form = this.fb.group({
    login: ['', [Validators.required, Validators.minLength(2)]],
    password: ['', [Validators.required, Validators.minLength(2)]]
  });

  constructor() {
    if (this.auth.isLoggedIn()) {
      this.router.navigate(['/reports']);
    }
  }

  submit(): void {
    this.error.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    const { login, password } = this.form.getRawValue();
    this.auth.login(login, password).subscribe({
      next: () => this.router.navigate(['/reports']),
      error: (err) => {
        this.error.set(apiError(err));
        this.loading.set(false);
      }
    });
  }
}

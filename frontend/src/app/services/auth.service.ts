import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { LoginResponse } from '../models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  readonly token = signal(localStorage.getItem('token') ?? '');
  readonly role = signal(localStorage.getItem('role') ?? '');
  readonly loginName = signal(localStorage.getItem('login') ?? '');

  readonly isLoggedIn = computed(() => this.token().length > 0);
  readonly isAdmin = computed(() => this.role() === 'admin');

  login(login: string, password: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>('/api/auth/login', { login, password }).pipe(
      tap(res => {
        localStorage.setItem('token', res.token);
        localStorage.setItem('role', res.role);
        localStorage.setItem('login', res.login);
        this.token.set(res.token);
        this.role.set(res.role);
        this.loginName.set(res.login);
      })
    );
  }

  logout(): void {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    localStorage.removeItem('login');
    this.token.set('');
    this.role.set('');
    this.loginName.set('');
    this.router.navigate(['/login']);
  }
}

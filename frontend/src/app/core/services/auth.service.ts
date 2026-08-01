import { inject, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { tap } from 'rxjs/operators';
import { Observable } from 'rxjs';
import { AuthResponse, LoginPayload, RegisterPayload, UpdateProfilePayload, User } from '../models/user.model';

const TOKEN_KEY = 'repsio_token';
const USER_KEY  = 'repsio_user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http   = inject(HttpClient);
  private router = inject(Router);

  currentUser = signal<User | null>(this._loadUser());

  login(payload: LoginPayload): Observable<AuthResponse> {
    return this.http.post<AuthResponse>('/auth/login', payload).pipe(
      tap(res => this._persist(res)),
    );
  }

  register(payload: RegisterPayload): Observable<AuthResponse> {
    return this.http.post<AuthResponse>('/auth/register', payload).pipe(
      tap(res => this._persist(res)),
    );
  }

  getProfile(): Observable<User> {
    return this.http.get<User>('/users/profile').pipe(
      tap(user => this._persistUser(user)),
    );
  }

  updateProfile(payload: UpdateProfilePayload): Observable<User> {
    return this.http.patch<User>('/users/profile', payload).pipe(
      tap(user => this._persistUser(user)),
    );
  }

  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this.currentUser.set(null);
    this.router.navigate(['/login']);
  }

  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  isAuthenticated(): boolean {
    return !!this.getToken();
  }

  private _persist(res: AuthResponse): void {
    localStorage.setItem(TOKEN_KEY, res.accessToken);
    this._persistUser(res.user);
  }

  private _persistUser(user: User): void {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    this.currentUser.set(user);
  }

  private _loadUser(): User | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as User) : null;
    } catch {
      return null;
    }
  }
}

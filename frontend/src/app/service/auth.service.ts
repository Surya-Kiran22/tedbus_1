import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { url } from '../config';
import { I18nService } from './i18n.service';
import { ThemeService, Theme } from './theme.service';

const TOKEN_KEY = 'tedbus_token';
const USER_KEY = 'tedbus_user';
const LEGACY_KEY = 'Loggedinuser'; // used by the original booking pages (sessionStorage)

export interface TedUser {
  _id: string;
  name: string;
  email: string;
  profilePicture?: string;
  verified: boolean;
  verifiedVia?: string | null;
  role: 'user' | 'admin';
  language: string;
  theme: Theme;
  notificationPrefs: { email: boolean; push: boolean; promotional: boolean };
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly user$ = new BehaviorSubject<TedUser | null>(null);
  readonly userChanges$ = this.user$.asObservable();

  constructor(private http: HttpClient, private i18n: I18nService, private theme: ThemeService) {
    this.restore();
  }

  get user(): TedUser | null {
    return this.user$.value;
  }
  get token(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  }
  get isLoggedIn(): boolean {
    return !!this.user && !!this.token;
  }
  get isVerified(): boolean {
    return !!this.user?.verified;
  }
  get isAdmin(): boolean {
    return this.user?.role === 'admin';
  }

  /** Restores the session from storage, then refreshes the profile (and synced preferences) from the server. */
  private restore(): void {
    try {
      const raw = localStorage.getItem(USER_KEY);
      if (raw && this.token) {
        this.setUser(JSON.parse(raw) as TedUser, false);
        this.http.get<{ user: TedUser }>(url + 'auth/me').subscribe({
          next: (r) => this.setUser(r.user, true),
          error: (e) => {
            if (e.status === 401) this.logout(false);
          },
        });
      }
    } catch {
      /* corrupted storage: stay logged out */
    }
  }

  private setUser(user: TedUser, applyPrefs: boolean): void {
    try {
      localStorage.setItem(USER_KEY, JSON.stringify(user));
      sessionStorage.setItem(LEGACY_KEY, JSON.stringify(user));
    } catch {
      /* ignore */
    }
    if (applyPrefs) {
      // Account preferences win so language and theme follow the user across devices.
      if (user.language) this.i18n.use(user.language);
      if (user.theme) this.theme.set(user.theme);
    }
    this.user$.next(user);
  }

  loginWithGoogle(credential: string): Observable<{ token: string; user: TedUser }> {
    return this.http.post<{ token: string; user: TedUser }>(url + 'auth/google', { credential }).pipe(
      tap((r) => {
        try {
          localStorage.setItem(TOKEN_KEY, r.token);
        } catch {
          /* ignore */
        }
        // First login on a device keeps what the visitor already chose; after that the account wins.
        this.setUser(r.user, true);
      })
    );
  }

  logout(reload = true): void {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      sessionStorage.removeItem(LEGACY_KEY);
    } catch {
      /* ignore */
    }
    this.user$.next(null);
    if (reload) window.location.reload();
  }

  requestEmailCode(): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(url + 'auth/email/request-code', {});
  }

  verifyEmail(code: string): Observable<{ user: TedUser }> {
    return this.http.post<{ user: TedUser }>(url + 'auth/email/verify', { code }).pipe(tap((r) => this.setUser(r.user, false)));
  }

  /** Saves preferences to the account (no-op when signed out; the local copy still applies). */
  savePreferences(prefs: Partial<Pick<TedUser, 'language' | 'theme' | 'notificationPrefs'>>): Observable<{ user: TedUser }> {
    return this.http.patch<{ user: TedUser }>(url + 'me/preferences', prefs).pipe(tap((r) => this.setUser(r.user, false)));
  }
}

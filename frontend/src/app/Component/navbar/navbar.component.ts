import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { ApiService } from '../../service/api.service';
import { AuthService } from '../../service/auth.service';
import { I18nService } from '../../service/i18n.service';
import { ThemeService } from '../../service/theme.service';
import { environment } from '../../../environments/environment';

declare const google: any; // Google Identity Services, loaded from index.html

@Component({
  selector: 'app-navbar',
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.css',
})
export class NavbarComponent implements OnInit, AfterViewInit, OnDestroy {
  menuOpen = false;
  unread = 0;
  private subs = new Subscription();
  private gsiReady = false;
  private gbtn?: ElementRef<HTMLElement>;

  // The button only exists while signed out, so it is rendered whenever it (re)appears.
  @ViewChild('gbtn') set googleButton(el: ElementRef<HTMLElement> | undefined) {
    this.gbtn = el;
    this.renderGoogleButton();
  }

  constructor(
    private router: Router,
    private api: ApiService,
    public auth: AuthService,
    public i18n: I18nService,
    public theme: ThemeService
  ) {}

  ngOnInit(): void {
    this.subs.add(this.auth.userChanges$.subscribe(() => this.refreshUnread()));
    this.subs.add(
      this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => {
        this.menuOpen = false;
        this.refreshUnread();
      })
    );
  }

  ngAfterViewInit(): void {
    this.initGoogle(0);
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  // The GSI script is loaded with `async`, so wait for it instead of assuming it is there.
  private initGoogle(attempt: number): void {
    if (typeof google === 'undefined' || !google.accounts) {
      if (attempt < 30) setTimeout(() => this.initGoogle(attempt + 1), 300);
      return;
    }
    google.accounts.id.initialize({
      client_id: environment.googleClientId,
      callback: (response: { credential: string }) => this.onGoogle(response.credential),
    });
    this.gsiReady = true;
    this.renderGoogleButton();
  }

  private renderGoogleButton(): void {
    if (!this.gsiReady || !this.gbtn) return;
    google.accounts.id.renderButton(this.gbtn.nativeElement, { theme: 'outline', size: 'medium', shape: 'pill', width: 150 });
  }

  private onGoogle(credential: string): void {
    this.auth.loginWithGoogle(credential).subscribe({
      next: () => this.router.navigateByUrl(this.router.url),
      error: (e) => console.error('Sign-in failed', e),
    });
  }

  private refreshUnread(): void {
    if (!this.auth.isLoggedIn) {
      this.unread = 0;
      return;
    }
    this.api.notifications(1).subscribe({ next: (r) => (this.unread = r.unread || 0), error: () => undefined });
  }

  changeLanguage(code: string): void {
    this.i18n.use(code); // instant, no reload
    if (this.auth.isLoggedIn) this.auth.savePreferences({ language: code }).subscribe({ error: () => undefined });
  }

  toggleTheme(): void {
    const next = this.theme.toggle(); // instant, persisted to localStorage
    if (this.auth.isLoggedIn) this.auth.savePreferences({ theme: next }).subscribe({ error: () => undefined });
  }

  signOut(): void {
    try {
      if (typeof google !== 'undefined') google.accounts.id.disableAutoSelect();
    } catch {
      /* ignore */
    }
    this.auth.logout();
  }
}

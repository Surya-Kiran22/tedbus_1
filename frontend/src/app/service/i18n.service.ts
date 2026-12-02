import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { LANGUAGES, TRANSLATIONS } from '../i18n/translations';

const STORAGE_KEY = 'tedbus_lang';
const DEFAULT_LANG = 'en';

@Injectable({ providedIn: 'root' })
export class I18nService {
  readonly languages = LANGUAGES;
  private readonly lang$ = new BehaviorSubject<string>(this.initial());
  readonly changes$ = this.lang$.asObservable();

  get current(): string {
    return this.lang$.value;
  }

  private initial(): string {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && TRANSLATIONS[saved]) return saved;
      const nav = (navigator.language || DEFAULT_LANG).slice(0, 2);
      if (TRANSLATIONS[nav]) return nav;
    } catch {
      /* storage unavailable */
    }
    return DEFAULT_LANG;
  }

  /** Switches language instantly (no reload). Persisting to the account is done by the caller. */
  use(code: string): void {
    if (!TRANSLATIONS[code]) code = DEFAULT_LANG;
    try {
      localStorage.setItem(STORAGE_KEY, code);
    } catch {
      /* ignore */
    }
    document.documentElement.lang = code;
    this.lang$.next(code);
  }

  /** Looks the key up in the current language, falls back to English, then to the key itself. */
  t(key: string, params?: Record<string, string | number>): string {
    const text = TRANSLATIONS[this.current]?.[key] ?? TRANSLATIONS[DEFAULT_LANG][key] ?? key;
    if (!params) return text;
    return text.replace(/\{(\w+)\}/g, (_, k: string) => (params[k] !== undefined ? String(params[k]) : ''));
  }
}

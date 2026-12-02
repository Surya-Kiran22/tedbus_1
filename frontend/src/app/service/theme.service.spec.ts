import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  let service: ThemeService;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
    TestBed.configureTestingModule({});
    service = TestBed.inject(ThemeService);
  });

  it('applies the saved preference on init', () => {
    localStorage.setItem('tedbus_theme', 'dark');
    service.init();
    expect(service.current).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBeTrue();
  });

  it('toggles instantly and persists across sessions', () => {
    service.set('light');
    expect(service.toggle()).toBe('dark');
    expect(localStorage.getItem('tedbus_theme')).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBeTrue();
  });

  it('falls back to the light default when nothing is saved and the OS has no preference', () => {
    spyOn(window, 'matchMedia').and.returnValue({ matches: false } as MediaQueryList);
    service.init();
    expect(service.current).toBe('light');
  });
});

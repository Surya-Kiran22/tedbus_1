import { TestBed } from '@angular/core/testing';
import { I18nService } from './i18n.service';

describe('I18nService', () => {
  let service: I18nService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(I18nService);
  });

  it('switches language instantly and persists the choice', () => {
    service.use('hi');
    expect(service.current).toBe('hi');
    expect(localStorage.getItem('tedbus_lang')).toBe('hi');
    expect(document.documentElement.lang).toBe('hi');
  });

  it('falls back to English for an unknown language', () => {
    service.use('xx');
    expect(service.current).toBe('en');
  });

  it('falls back to English, then to the key, when a translation is missing', () => {
    service.use('ta');
    expect(service.t('definitely.not.a.key')).toBe('definitely.not.a.key');
    expect(service.t('nav.busTickets')).not.toBe('nav.busTickets');
  });

  it('fills {placeholders}', () => {
    service.use('en');
    expect(service.t('nav.busTickets', { x: 1 })).toBe('Bus Tickets');
  });
});

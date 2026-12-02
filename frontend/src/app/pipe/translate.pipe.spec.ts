import { TestBed } from '@angular/core/testing';
import { I18nService } from '../service/i18n.service';
import { TranslatePipe } from './translate.pipe';

describe('TranslatePipe', () => {
  it('re-evaluates after a language change (no reload needed)', () => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    const i18n = TestBed.inject(I18nService);
    const pipe = new TranslatePipe(i18n);
    i18n.use('en');
    const english = pipe.transform('nav.busTickets');
    i18n.use('hi');
    expect(pipe.transform('nav.busTickets')).not.toBe(english);
  });
});

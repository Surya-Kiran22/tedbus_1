import { Pipe, PipeTransform } from '@angular/core';
import { I18nService } from '../service/i18n.service';

// Impure on purpose: it must re-evaluate when the language changes without a page reload.
@Pipe({ name: 't', pure: false })
export class TranslatePipe implements PipeTransform {
  constructor(private i18n: I18nService) {}

  transform(key: string, params?: Record<string, string | number>): string {
    return this.i18n.t(key, params);
  }
}

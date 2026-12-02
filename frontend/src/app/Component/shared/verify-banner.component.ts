import { Component } from '@angular/core';
import { AuthService } from '../../service/auth.service';
import { I18nService } from '../../service/i18n.service';

// Shown above any feature that needs a verified account.
@Component({
  selector: 'app-verify-banner',
  template: `
    <div *ngIf="!auth.isLoggedIn" class="tb-card mb-4 text-sm bg-amber-50">
      {{ 'common.signinRequired' | t }}
    </div>
    <div *ngIf="auth.isLoggedIn && !auth.isVerified" class="tb-card mb-4 border-amber-300">
      <p class="font-semibold">{{ 'verify.title' | t }}</p>
      <p class="text-sm opacity-80 mb-3">{{ 'verify.body' | t }}</p>
      <div class="flex flex-wrap gap-2 items-center">
        <button class="tb-btn-primary" [disabled]="busy" (click)="sendCode()">{{ 'verify.send' | t }}</button>
        <input *ngIf="sent" class="tb-input !w-40" maxlength="6" inputmode="numeric" [(ngModel)]="code" [placeholder]="i18n.t('verify.code')" />
        <button *ngIf="sent" class="tb-btn" [disabled]="busy || code.length !== 6" (click)="confirm()">{{ 'verify.confirm' | t }}</button>
      </div>
      <p *ngIf="msg" class="text-sm mt-2">{{ msg }}</p>
    </div>
  `,
})
export class VerifyBannerComponent {
  sent = false;
  busy = false;
  code = '';
  msg = '';
  constructor(public auth: AuthService, public i18n: I18nService) {}

  sendCode(): void {
    this.busy = true;
    this.auth.requestEmailCode().subscribe({
      next: (r) => { this.sent = true; this.msg = r.message; this.busy = false; },
      error: (e) => { this.msg = e?.error?.error || this.i18n.t('common.error'); this.busy = false; },
    });
  }

  confirm(): void {
    this.busy = true;
    this.auth.verifyEmail(this.code).subscribe({
      next: () => { this.msg = this.i18n.t('verify.done'); this.busy = false; },
      error: (e) => { this.msg = e?.error?.error || this.i18n.t('common.error'); this.busy = false; },
    });
  }
}

import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../../service/api.service';
import { AuthService } from '../../service/auth.service';
import { I18nService } from '../../service/i18n.service';

// Public route page: average rating + recent reviews (hidden/removed reviews never count).
@Component({
  selector: 'app-route-reviews',
  template: `
    <div class="tb-page" *ngIf="data as d; else state">
      <a routerLink="/reviews" class="text-sm hover:underline">← {{ 'common.back' | t }}</a>
      <h1 class="text-2xl font-bold my-2">{{ d.route.from }} → {{ d.route.to }}</h1>
      <div class="tb-card flex items-center gap-4 mb-4">
        <div class="text-4xl font-bold">{{ d.average ?? '–' }}</div>
        <div>
          <div class="text-amber-400 text-xl" *ngIf="d.average">{{ '★★★★★'.slice(0, round(d.average)) }}<span class="text-gray-300">{{ '★★★★★'.slice(round(d.average)) }}</span></div>
          <div class="text-sm opacity-70">{{ d.count }} {{ 'reviews.count' | t }}</div>
        </div>
      </div>
      <h2 class="font-semibold mb-2">{{ 'reviews.recent' | t }}</h2>
      <p *ngIf="msg" class="text-sm mb-2" role="status">{{ msg }}</p>
      <p *ngIf="d.reviews.length === 0" class="opacity-70 text-sm">{{ 'common.noResults' | t }}</p>
      <div *ngFor="let r of d.reviews" class="tb-card mb-3">
        <div class="flex items-center gap-2 text-sm">
          <img *ngIf="r.author?.profilePicture" [src]="r.author.profilePicture" class="w-7 h-7 rounded-full" alt="" referrerpolicy="no-referrer" />
          <a class="font-semibold hover:underline" [routerLink]="['/community/user', r.author?._id]">{{ r.author?.name }}</a>
          <span *ngIf="r.trusted" class="text-xs rounded-full px-2 py-0.5 bg-green-100 text-green-700">🏅 {{ 'reviews.trusted' | t }}</span>
          <span class="ml-auto text-amber-400">{{ '★★★★★'.slice(0, r.rating) }}</span>
        </div>
        <p class="text-sm mt-1">{{ r.text }}</p>
        <div class="flex gap-2 mt-2">
          <button class="tb-btn !py-0.5 text-xs" (click)="upvote(r)">👍 {{ 'reviews.helpful' | t }} ({{ r.upvoteCount }})</button>
          <button class="tb-btn !py-0.5 text-xs" (click)="startReport(r)">⚑ {{ 'common.report' | t }}</button>
        </div>
        <div *ngIf="reporting === r._id" class="flex gap-2 mt-2">
          <input class="tb-input" maxlength="300" [(ngModel)]="reason" [placeholder]="i18n.t('common.reason')" />
          <button class="tb-btn-primary" [disabled]="reason.trim().length < 3" (click)="sendReport(r)">{{ 'common.send' | t }}</button>
        </div>
      </div>
    </div>
    <ng-template #state><div class="tb-page">{{ (failed ? 'common.error' : 'common.loading') | t }}</div></ng-template>
  `,
})
export class RouteReviewsComponent implements OnInit {
  data: any = null;
  failed = false;
  msg = '';
  reporting = '';
  reason = '';
  constructor(private route: ActivatedRoute, private api: ApiService, public auth: AuthService, public i18n: I18nService) {}

  ngOnInit(): void {
    this.route.paramMap.subscribe((p) => this.load(p.get('id') || ''));
  }

  private load(id: string): void {
    this.api.routeReviews(id).subscribe({ next: (r) => (this.data = r), error: () => (this.failed = true) });
  }

  round(n: number): number { return Math.round(n); }
  private say(m: string): void { this.msg = m; setTimeout(() => (this.msg = ''), 3500); }

  upvote(r: any): void {
    if (!this.auth.isLoggedIn) { this.say(this.i18n.t('common.signinRequired')); return; }
    this.api.upvoteReview(r._id).subscribe({ next: (x) => (r.upvoteCount = x.upvoteCount), error: (e) => this.say(e?.error?.error || this.i18n.t('common.error')) });
  }

  startReport(r: any): void {
    if (!this.auth.isLoggedIn) { this.say(this.i18n.t('common.signinRequired')); return; }
    this.reporting = r._id; this.reason = '';
  }

  sendReport(r: any): void {
    this.api.report('review', r._id, this.reason).subscribe({
      next: (x) => { this.reporting = ''; this.say(this.i18n.t('community.reported')); if (x.hidden) this.load(this.data.route._id); },
      error: (e) => { this.reporting = ''; this.say(e?.error?.error || this.i18n.t('common.error')); },
    });
  }
}

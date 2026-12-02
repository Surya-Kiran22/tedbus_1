import { Component, OnInit } from '@angular/core';
import { ApiService } from '../../service/api.service';
import { AuthService } from '../../service/auth.service';
import { I18nService } from '../../service/i18n.service';

// Moderator queue: review reported posts, comments and reviews.
@Component({
  selector: 'app-moderation',
  template: `
    <div class="tb-page">
      <h1 class="text-2xl font-bold mb-4">🛡 {{ 'moderation.title' | t }}</h1>
      <p *ngIf="!auth.isAdmin" class="tb-card">Moderator access only.</p>
      <ng-container *ngIf="auth.isAdmin">
        <p *ngIf="!loading && reports.length === 0" class="opacity-70">{{ 'moderation.none' | t }}</p>
        <div *ngFor="let r of reports" class="tb-card mb-3">
          <div class="text-xs uppercase opacity-60">{{ r.targetType }} · {{ r.target?.status || 'deleted' }} · {{ r.target?.reportCount }} reports</div>
          <div class="font-medium">{{ r.target?.title || r.target?.text }}</div>
          <p class="text-sm" *ngIf="r.target?.body">{{ r.target.body }}</p>
          <p class="text-sm mt-1">{{ 'common.reason' | t }}: <em>{{ r.reason }}</em> ({{ r.reporter?.name }})</p>
          <div class="flex gap-2 mt-2">
            <button class="tb-btn-primary" (click)="act(r, 'remove')">{{ 'moderation.remove' | t }}</button>
            <button class="tb-btn" (click)="act(r, 'restore')">{{ 'moderation.restore' | t }}</button>
            <button class="tb-btn" (click)="act(r, 'dismiss')">{{ 'moderation.dismiss' | t }}</button>
          </div>
        </div>
      </ng-container>
    </div>
  `,
})
export class ModerationComponent implements OnInit {
  reports: any[] = [];
  loading = true;
  constructor(private api: ApiService, public auth: AuthService, public i18n: I18nService) {}

  ngOnInit(): void {
    if (!this.auth.isAdmin) { this.loading = false; return; }
    this.api.modReports().subscribe({ next: (r) => { this.reports = r.reports; this.loading = false; }, error: () => (this.loading = false) });
  }

  act(r: any, action: 'remove' | 'restore' | 'dismiss'): void {
    this.api.modAction(r._id, action).subscribe(() => (this.reports = this.reports.filter((x) => x._id !== r._id)));
  }
}

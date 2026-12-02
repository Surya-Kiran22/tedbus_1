import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../../service/api.service';
import { AuthService } from '../../service/auth.service';
import { I18nService } from '../../service/i18n.service';

// Public traveller profile: posts, comments and reviews, plus activity totals.
@Component({
  selector: 'app-user-activity',
  template: `
    <div class="tb-page" *ngIf="data as d; else state">
      <div class="tb-card flex items-center gap-4 mb-4">
        <img *ngIf="d.user.profilePicture" [src]="d.user.profilePicture" alt="" class="w-16 h-16 rounded-full" referrerpolicy="no-referrer" />
        <div>
          <h1 class="text-xl font-bold">{{ d.user.name }} <span *ngIf="d.user.verified" class="text-xs text-green-600">✔ {{ 'verify.badge' | t }}</span></h1>
          <p class="text-sm opacity-70">{{ 'community.activity' | t }}</p>
        </div>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4 text-center">
        <div class="tb-card"><div class="text-2xl font-bold">{{ d.stats.posts }}</div><div class="text-xs">{{ 'community.posts' | t }}</div></div>
        <div class="tb-card"><div class="text-2xl font-bold">{{ d.stats.comments }}</div><div class="text-xs">{{ 'community.comments' | t }}</div></div>
        <div class="tb-card"><div class="text-2xl font-bold">{{ d.stats.reviews }}</div><div class="text-xs">{{ 'reviews.count' | t }}</div></div>
        <div class="tb-card"><div class="text-2xl font-bold">{{ d.stats.likesReceived }}</div><div class="text-xs">{{ 'community.likesReceived' | t }}</div></div>
      </div>
      <h2 class="font-semibold mb-2">{{ 'community.posts' | t }}</h2>
      <div class="space-y-2 mb-4">
        <a *ngFor="let p of d.posts" class="tb-card block hover:shadow-md" [routerLink]="['/community']" [queryParams]="{ post: p._id }">
          <div class="font-medium">{{ p.title }}</div>
          <div class="text-xs opacity-60">♥ {{ p.likeCount }} · 💬 {{ p.commentCount }}</div>
        </a>
        <p *ngIf="d.posts.length === 0" class="text-sm opacity-60">{{ 'common.noResults' | t }}</p>
      </div>
      <h2 class="font-semibold mb-2">{{ 'community.comments' | t }}</h2>
      <div class="space-y-2">
        <div *ngFor="let c of d.comments" class="tb-card text-sm">{{ c.text }} <span class="opacity-60" *ngIf="c.post">— {{ c.post.title }}</span></div>
        <p *ngIf="d.comments.length === 0" class="text-sm opacity-60">{{ 'common.noResults' | t }}</p>
      </div>
    </div>
    <ng-template #state><div class="tb-page">{{ (failed ? 'common.error' : 'common.loading') | t }}</div></ng-template>
  `,
})
export class UserActivityComponent implements OnInit {
  data: any = null;
  failed = false;
  constructor(private route: ActivatedRoute, private api: ApiService, public auth: AuthService, public i18n: I18nService) {}

  ngOnInit(): void {
    this.route.paramMap.subscribe((p) => {
      this.data = null;
      this.failed = false;
      this.api.userActivity(p.get('id') || '').subscribe({ next: (r) => (this.data = r), error: () => (this.failed = true) });
    });
  }
}

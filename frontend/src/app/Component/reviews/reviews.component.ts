import { Component, OnInit } from '@angular/core';
import { ApiService } from '../../service/api.service';
import { AuthService } from '../../service/auth.service';
import { I18nService } from '../../service/i18n.service';

// "My reviews" hub: review completed journeys, edit within 24 h.
@Component({
  selector: 'app-reviews',
  templateUrl: './reviews.component.html',
})
export class ReviewsComponent implements OnInit {
  eligible: any[] = [];
  upcoming: any[] = [];
  mine: any[] = [];
  drafts: Record<string, { rating: number; text: string }> = {};
  editing = '';
  edit = { rating: 5, text: '' };
  msg = '';
  stars = [1, 2, 3, 4, 5];

  constructor(private api: ApiService, public auth: AuthService, public i18n: I18nService) {}

  ngOnInit(): void { this.refresh(); }

  refresh(): void {
    if (!this.auth.isLoggedIn || !this.auth.user) return;
    this.api.eligible().subscribe((r) => {
      this.eligible = r.bookings;
      r.bookings.forEach((b: any) => { if (!this.drafts[b._id]) this.drafts[b._id] = { rating: 5, text: '' }; });
    });
    this.api.myReviews().subscribe((r) => (this.mine = r.reviews));
    this.api.bookings(this.auth.user._id).subscribe((list: any[]) => (this.upcoming = list.filter((b) => b.status === 'upcoming')));
  }

  say(m: string): void { this.msg = m; setTimeout(() => (this.msg = ''), 4000); }
  private fail(e: any): void { this.say(e?.error?.error || this.i18n.t('common.error')); }

  submit(b: any): void {
    const d = this.drafts[b._id];
    this.api.createReview({ bookingId: b._id, rating: d.rating, text: d.text }).subscribe({
      next: () => { this.say(this.i18n.t('reviews.thanks')); this.refresh(); },
      error: (e) => this.fail(e),
    });
  }

  markComplete(b: any): void {
    this.api.completeBooking(b._id).subscribe({ next: () => this.refresh(), error: (e) => this.fail(e) });
  }

  startEdit(r: any): void { this.editing = r._id; this.edit = { rating: r.rating, text: r.text }; }

  saveEdit(r: any): void {
    this.api.editReview(r._id, this.edit).subscribe({
      next: () => { this.editing = ''; this.refresh(); },
      error: (e) => { this.fail(e); this.refresh(); },
    });
  }

  until(iso: string): string { return new Date(iso).toLocaleString(this.i18n.current); }
}

import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { url } from '../config';

// Thin typed wrappers around the TedBus REST API, one group per feature.
@Injectable({ providedIn: 'root' })
export class ApiService {
  constructor(private http: HttpClient) {}

  // ---- community ----
  posts(params: Record<string, string | number>): Observable<any> {
    let p = new HttpParams();
    Object.keys(params).forEach((k) => {
      if (params[k] !== '' && params[k] !== undefined) p = p.set(k, String(params[k]));
    });
    return this.http.get(url + 'community/posts', { params: p });
  }
  post(id: string): Observable<any> { return this.http.get(url + `community/posts/${id}`); }
  popular(): Observable<any> { return this.http.get(url + 'community/popular'); }
  forums(): Observable<any> { return this.http.get(url + 'community/forums'); }
  createPost(body: unknown): Observable<any> { return this.http.post(url + 'community/posts', body); }
  deletePost(id: string): Observable<any> { return this.http.delete(url + `community/posts/${id}`); }
  likePost(id: string): Observable<any> { return this.http.post(url + `community/posts/${id}/like`, {}); }
  addComment(id: string, text: string): Observable<any> { return this.http.post(url + `community/posts/${id}/comments`, { text }); }
  userActivity(id: string): Observable<any> { return this.http.get(url + `community/users/${id}`); }
  report(targetType: 'post' | 'comment' | 'review', targetId: string, reason: string): Observable<any> {
    return this.http.post(url + 'reports', { targetType, targetId, reason });
  }
  modReports(): Observable<any> { return this.http.get(url + 'moderation/reports'); }
  modAction(id: string, action: 'remove' | 'restore' | 'dismiss'): Observable<any> { return this.http.post(url + `moderation/reports/${id}`, { action }); }

  // ---- notifications ----
  notifications(page = 1): Observable<any> { return this.http.get(url + `notifications?page=${page}`); }
  notificationConfig(): Observable<any> { return this.http.get(url + 'notifications/config'); }
  readAll(): Observable<any> { return this.http.post(url + 'notifications/read-all', {}); }
  retryNotification(id: string): Observable<any> { return this.http.post(url + `notifications/${id}/retry`, {}); }
  testNotification(): Observable<any> { return this.http.post(url + 'notifications/test', {}); }
  pushSubscribe(subscription: unknown): Observable<any> { return this.http.post(url + 'notifications/push/subscribe', { subscription }); }

  // ---- planner ----
  geocode(q: string): Observable<any> { return this.http.get(url + `planner/geocode?q=${encodeURIComponent(q)}`); }
  planRoute(body: unknown): Observable<any> { return this.http.post(url + 'planner/route', body); }
  savedRoutes(): Observable<any> { return this.http.get(url + 'planner/saved'); }
  saveRoute(body: unknown): Observable<any> { return this.http.post(url + 'planner/saved', body); }
  deleteSavedRoute(id: string): Observable<any> { return this.http.delete(url + `planner/saved/${id}`); }

  // ---- reviews ----
  eligible(): Observable<any> { return this.http.get(url + 'reviews/eligible'); }
  myReviews(): Observable<any> { return this.http.get(url + 'reviews/mine'); }
  createReview(body: unknown): Observable<any> { return this.http.post(url + 'reviews', body); }
  editReview(id: string, body: unknown): Observable<any> { return this.http.patch(url + `reviews/${id}`, body); }
  upvoteReview(id: string): Observable<any> { return this.http.post(url + `reviews/${id}/upvote`, {}); }
  routeReviews(routeId: string): Observable<any> { return this.http.get(url + `routes/${routeId}/reviews`); }
  bookings(userId: string): Observable<any> { return this.http.get(url + `booking/${userId}`); }
  cancelBooking(id: string): Observable<any> { return this.http.patch(url + `booking/${id}/cancel`, {}); }
  completeBooking(id: string): Observable<any> { return this.http.patch(url + `booking/${id}/complete`, {}); }
}

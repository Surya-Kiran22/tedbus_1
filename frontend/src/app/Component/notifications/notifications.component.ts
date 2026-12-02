import { Component, OnInit } from '@angular/core';
import { ApiService } from '../../service/api.service';
import { AuthService } from '../../service/auth.service';
import { I18nService } from '../../service/i18n.service';

@Component({
  selector: 'app-notifications',
  templateUrl: './notifications.component.html',
})
export class NotificationsComponent implements OnInit {
  tab: 'history' | 'prefs' = 'history';
  items: any[] = [];
  unread = 0;
  page = 1;
  pages = 1;
  loading = false;
  msg = '';
  prefs = { email: true, push: true, promotional: false };
  pushAvailable = false;
  pushOn = false;
  vapid: string | null = null;

  constructor(private api: ApiService, public auth: AuthService, public i18n: I18nService) {}

  ngOnInit(): void {
    if (!this.auth.isLoggedIn) return;
    if (this.auth.user) this.prefs = { ...this.auth.user.notificationPrefs };
    this.load(true);
    this.api.notificationConfig().subscribe((c) => {
      this.vapid = c.vapidPublicKey;
      this.pushAvailable = !!c.pushEnabled && 'serviceWorker' in navigator && 'PushManager' in window;
      if (this.pushAvailable) {
        navigator.serviceWorker.getRegistration('/push-sw.js').then((reg) => reg?.pushManager.getSubscription().then((s) => (this.pushOn = !!s)));
      }
    });
  }

  load(reset: boolean): void {
    if (reset) { this.page = 1; this.items = []; }
    this.loading = true;
    this.api.notifications(this.page).subscribe({
      next: (r) => { this.items = reset ? r.notifications : [...this.items, ...r.notifications]; this.unread = r.unread; this.pages = r.pages; this.loading = false; },
      error: () => (this.loading = false),
    });
  }

  say(m: string): void { this.msg = m; setTimeout(() => (this.msg = ''), 3500); }

  markAll(): void { this.api.readAll().subscribe(() => { this.items.forEach((n) => (n.read = true)); this.unread = 0; }); }

  sendTest(): void { this.api.testNotification().subscribe({ next: () => this.load(true), error: () => this.say(this.i18n.t('common.error')) }); }

  retry(n: any): void {
    this.api.retryNotification(n._id).subscribe({ next: (r) => Object.assign(n, r.notification), error: () => this.say(this.i18n.t('common.error')) });
  }

  hasFailed(n: any): boolean { return n.channels.some((c: any) => c.status === 'failed'); }

  statusLabel(s: string): string { return this.i18n.t('notif.' + s); }

  savePrefs(): void {
    this.auth.savePreferences({ notificationPrefs: this.prefs }).subscribe({ next: () => this.say(this.i18n.t('notif.saved')), error: () => this.say(this.i18n.t('common.error')) });
  }

  private b64ToUint8(b64: string): Uint8Array {
    const pad = '='.repeat((4 - (b64.length % 4)) % 4);
    const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(raw, (c) => c.charCodeAt(0));
  }

  async enablePush(): Promise<void> {
    try {
      if (!this.vapid) return;
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { this.say('Notification permission was denied in the browser'); return; }
      const reg = await navigator.serviceWorker.register('/push-sw.js');
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: this.b64ToUint8(this.vapid) as BufferSource });
      this.api.pushSubscribe(sub.toJSON()).subscribe({ next: () => { this.pushOn = true; this.say(this.i18n.t('notif.pushOn')); } });
    } catch {
      this.say(this.i18n.t('common.error'));
    }
  }

  dt(iso: string): string { return new Date(iso).toLocaleString(this.i18n.current); }
}

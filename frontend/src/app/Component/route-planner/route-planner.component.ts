import { AfterViewInit, Component, OnDestroy, OnInit } from '@angular/core';
import { ApiService } from '../../service/api.service';
import { AuthService } from '../../service/auth.service';
import { I18nService } from '../../service/i18n.service';

declare const L: any; // Leaflet, loaded from the CDN in index.html

interface Place { label: string; lat: number; lng: number; }
interface Field { text: string; place: Place | null; options: Place[]; }

const COLORS: Record<string, string> = { low: '#22c55e', moderate: '#f59e0b', heavy: '#ef4444' };

@Component({
  selector: 'app-route-planner',
  templateUrl: './route-planner.component.html',
})
export class RoutePlannerComponent implements OnInit, AfterViewInit, OnDestroy {
  start: Field = this.blank();
  end: Field = this.blank();
  waypoints: Field[] = [];
  result: any = null;
  selected = 0;
  sortBy: 'durationMin' | 'distanceKm' | 'delayMin' = 'durationMin';
  loading = false;
  error = '';
  changeMsg = '';
  autoRefresh = true;
  saved: any[] = [];
  saveName = '';
  notice = '';

  private map: any;
  private layer: any;
  private timer: any;
  private searchTimers = new Map<Field, any>();

  constructor(private api: ApiService, public auth: AuthService, public i18n: I18nService) {}

  private blank(): Field { return { text: '', place: null, options: [] }; }

  ngOnInit(): void {
    this.loadSaved();
    // Traffic refresh while the page is open: a new estimate every minute.
    this.timer = setInterval(() => { if (this.autoRefresh && this.result && !this.loading) this.plan(true); }, 60000);
  }

  ngAfterViewInit(): void {
    if (typeof L === 'undefined') { this.error = 'Map library failed to load. Check your internet connection.'; return; }
    this.map = L.map('tb-map').setView([17.385, 78.4867], 6);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap contributors' }).addTo(this.map);
    this.layer = L.layerGroup().addTo(this.map);
    setTimeout(() => this.map.invalidateSize(), 200);
  }

  ngOnDestroy(): void {
    clearInterval(this.timer);
    this.searchTimers.forEach((t) => clearTimeout(t));
    if (this.map) this.map.remove();
  }

  // ---------- place search ----------
  onType(f: Field): void {
    f.place = null;
    clearTimeout(this.searchTimers.get(f));
    if (f.text.trim().length < 3) { f.options = []; return; }
    this.searchTimers.set(f, setTimeout(() => {
      this.api.geocode(f.text.trim()).subscribe({ next: (r) => (f.options = r.results), error: () => (f.options = []) });
    }, 400));
  }

  choose(f: Field, p: Place): void { f.place = p; f.text = p.label; f.options = []; }

  addWaypoint(): void { if (this.waypoints.length < 8) this.waypoints.push(this.blank()); }
  removeWaypoint(i: number): void { this.waypoints.splice(i, 1); }
  swap(): void { const s = this.start; this.start = this.end; this.end = s; }

  // ---------- planning ----------
  canPlan(): boolean { return !!this.start.place && !!this.end.place && this.waypoints.every((w) => !!w.place); }

  plan(silent = false): void {
    if (!this.canPlan()) { this.error = this.i18n.t('planner.selectPlace'); return; }
    if (!silent) { this.loading = true; this.error = ''; this.changeMsg = ''; }
    const pt = (f: Field) => ({ lat: f.place!.lat, lng: f.place!.lng, label: f.place!.label });
    this.api.planRoute({ start: pt(this.start), end: pt(this.end), waypoints: this.waypoints.map(pt) }).subscribe({
      next: (r) => {
        const before = this.result;
        if (silent && before) this.detectChange(before, r);
        this.result = r;
        if (!silent || this.selected >= r.routes.length) this.selected = r.recommended;
        this.loading = false;
        this.draw(!silent);
      },
      error: (e) => { this.loading = false; if (!silent) this.error = e?.error?.error || this.i18n.t('common.error'); },
    });
  }

  private detectChange(before: any, after: any): void {
    const a = before.routes[this.selected], b = after.routes[this.selected];
    if (a && b && (a.congestion !== b.congestion || Math.abs(a.durationMin - b.durationMin) >= 3)) {
      this.changeMsg = `${this.i18n.t('planner.traffic')}: ${this.i18n.t('planner.' + a.congestion)} → ${this.i18n.t('planner.' + b.congestion)} (${a.durationMin} → ${b.durationMin} ${this.i18n.t('planner.minutes')})`;
    }
  }

  select(i: number): void { this.selected = i; this.draw(false); }

  sorted(): any[] {
    if (!this.result) return [];
    return [...this.result.routes].sort((x: any, y: any) => x[this.sortBy] - y[this.sortBy]);
  }

  private draw(fit: boolean): void {
    if (!this.map || !this.result) return;
    this.layer.clearLayers();
    const ll = (c: number[][]) => c.map((p) => [p[1], p[0]]);
    // alternatives first (thin, grey) so the selected route sits on top
    this.result.routes.forEach((r: any, i: number) => {
      if (i !== this.selected) {
        L.polyline(ll(r.geometry.coordinates), { color: '#94a3b8', weight: 5, opacity: 0.7 }).on('click', () => this.select(i)).addTo(this.layer);
      }
    });
    const cur = this.result.routes[this.selected];
    cur.segments.forEach((s: any) => L.polyline(ll(s.coordinates), { color: COLORS[s.level], weight: 7, opacity: 0.95 }).addTo(this.layer));
    const pts: Place[] = [this.start.place!, ...this.waypoints.map((w) => w.place!), this.end.place!];
    pts.forEach((p, i) => L.marker([p.lat, p.lng]).bindPopup((i === 0 ? 'A: ' : i === pts.length - 1 ? 'B: ' : `${i}: `) + p.label).addTo(this.layer));
    if (fit) this.map.fitBounds(L.polyline(ll(cur.geometry.coordinates)).getBounds(), { padding: [30, 30] });
  }

  tagLabel(t: string): string { return this.i18n.t(t === 'fastest' ? 'planner.fastest' : t === 'shortest' ? 'planner.shortest' : 'planner.leastTraffic'); }
  color(level: string): string { return COLORS[level]; }
  updated(): string { return this.result ? new Date(this.result.updatedAt).toLocaleTimeString(this.i18n.current) : ''; }

  // ---------- saved routes ----------
  loadSaved(): void { if (this.auth.isLoggedIn) this.api.savedRoutes().subscribe((r) => (this.saved = r.routes)); }

  save(): void {
    if (!this.result || !this.saveName.trim()) return;
    const cur = this.result.routes[this.selected];
    const pt = (f: Field) => ({ lat: f.place!.lat, lng: f.place!.lng, label: f.place!.label });
    this.api.saveRoute({ name: this.saveName.trim(), start: pt(this.start), end: pt(this.end), waypoints: this.waypoints.map(pt), lastDistanceKm: cur.distanceKm, lastDurationMin: cur.durationMin }).subscribe({
      next: () => { this.saveName = ''; this.say(this.i18n.t('notif.saved')); this.loadSaved(); },
      error: (e) => this.say(e?.error?.error || this.i18n.t('common.error')),
    });
  }

  open(s: any): void {
    const f = (p: Place): Field => ({ text: p.label, place: { label: p.label, lat: p.lat, lng: p.lng }, options: [] });
    this.start = f(s.start);
    this.end = f(s.end);
    this.waypoints = s.waypoints.map(f);
    this.plan();
  }

  remove(s: any): void { this.api.deleteSavedRoute(s._id).subscribe(() => (this.saved = this.saved.filter((x) => x._id !== s._id))); }

  private say(m: string): void { this.notice = m; setTimeout(() => (this.notice = ''), 3500); }
}

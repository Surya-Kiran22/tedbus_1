import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../../service/api.service';
import { AuthService } from '../../service/auth.service';
import { I18nService } from '../../service/i18n.service';

interface CommentBox { comments: any[]; text: string; loaded: boolean; busy: boolean; }

@Component({
  selector: 'app-community',
  templateUrl: './community.component.html',
})
export class CommunityComponent implements OnInit {
  forums: any[] = [];
  posts: any[] = [];
  trending: any[] = [];
  forum = '';
  sort = 'recent';
  q = '';
  page = 1;
  pages = 1;
  loading = false;
  notice = '';
  showCompose = false;
  posting = false;
  compose = { forum: 'stories', title: '', body: '', routeTag: '', image: '' };
  boxes: Record<string, CommentBox> = {};
  shareOpen = '';
  reportFor = '';
  reportReason = '';

  constructor(private api: ApiService, public auth: AuthService, public i18n: I18nService, private route: ActivatedRoute) {}

  ngOnInit(): void {
    this.api.forums().subscribe((r) => (this.forums = r.forums));
    this.api.popular().subscribe((r) => (this.trending = r.posts));
    this.load(true);
  }

  load(reset: boolean): void {
    if (reset) { this.page = 1; this.posts = []; }
    this.loading = true;
    this.api.posts({ forum: this.forum, sort: this.sort, q: this.q.trim(), page: this.page }).subscribe({
      next: (r) => {
        this.posts = reset ? r.posts : [...this.posts, ...r.posts];
        this.pages = r.pages;
        this.loading = false;
        const focus = this.route.snapshot.queryParamMap.get('post');
        if (reset && focus && !this.posts.some((p) => p._id === focus)) {
          this.api.post(focus).subscribe({ next: (x) => (this.posts = [x.post, ...this.posts]), error: () => undefined });
        }
      },
      error: () => { this.loading = false; this.say(this.i18n.t('common.error')); },
    });
  }

  setForum(f: string): void { this.forum = f; this.load(true); }
  setSort(s: string): void { this.sort = s; this.load(true); }
  more(): void { this.page += 1; this.load(false); }

  say(msg: string): void {
    this.notice = msg;
    setTimeout(() => (this.notice = ''), 4000);
  }

  private fail(e: any): void { this.say(e?.error?.error || this.i18n.t('common.error')); }

  // ---------- compose ----------
  canPost(): boolean {
    return this.auth.isLoggedIn && this.auth.isVerified;
  }

  onPhoto(ev: Event): void {
    const file = (ev.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { this.say('Please choose an image file'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Shrink to max 1024px and re-encode so uploads stay small (server limit is ~500 KB).
        const scale = Math.min(1, 1024 / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
        this.compose.image = canvas.toDataURL('image/jpeg', 0.7);
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  }

  publish(): void {
    this.posting = true;
    this.api.createPost({ ...this.compose, image: this.compose.image || undefined }).subscribe({
      next: () => {
        this.posting = false;
        this.showCompose = false;
        this.compose = { forum: this.compose.forum, title: '', body: '', routeTag: '', image: '' };
        this.load(true);
        this.api.forums().subscribe((r) => (this.forums = r.forums));
      },
      error: (e) => { this.posting = false; this.fail(e); },
    });
  }

  // ---------- like / comment ----------
  like(p: any): void {
    if (!this.auth.isLoggedIn) { this.say(this.i18n.t('common.signinRequired')); return; }
    this.api.likePost(p._id).subscribe({
      next: (r) => { p.likedByMe = r.liked; p.likeCount = r.likeCount; },
      error: (e) => this.fail(e),
    });
  }

  toggleComments(p: any): void {
    const box = this.boxes[p._id];
    if (box) { delete this.boxes[p._id]; return; }
    this.boxes[p._id] = { comments: [], text: '', loaded: false, busy: false };
    this.api.post(p._id).subscribe({
      next: (r) => { const b = this.boxes[p._id]; if (b) { b.comments = r.comments; b.loaded = true; } },
      error: (e) => this.fail(e),
    });
  }

  addComment(p: any): void {
    const box = this.boxes[p._id];
    if (!box || !box.text.trim()) return;
    box.busy = true;
    this.api.addComment(p._id, box.text).subscribe({
      next: (r) => { box.comments.push(r.comment); box.text = ''; box.busy = false; p.commentCount += 1; },
      error: (e) => { box.busy = false; this.fail(e); },
    });
  }

  remove(p: any): void {
    this.api.deletePost(p._id).subscribe({ next: () => (this.posts = this.posts.filter((x) => x._id !== p._id)), error: (e) => this.fail(e) });
  }

  // ---------- report ----------
  startReport(id: string): void {
    if (!this.auth.isLoggedIn) { this.say(this.i18n.t('common.signinRequired')); return; }
    this.reportFor = id; this.reportReason = '';
  }
  sendReport(type: 'post' | 'comment'): void {
    this.api.report(type, this.reportFor, this.reportReason).subscribe({
      next: () => { this.reportFor = ''; this.say(this.i18n.t('community.reported')); },
      error: (e) => { this.reportFor = ''; this.fail(e); },
    });
  }

  // ---------- social sharing ----------
  link(p: any): string { return `${window.location.origin}/community?post=${p._id}`; }
  shareText(p: any): string { return `${p.title} | TedBus community`; }
  native(p: any): void {
    const nav = navigator as any;
    if (nav.share) { nav.share({ title: p.title, text: this.shareText(p), url: this.link(p) }).catch(() => undefined); }
    else { this.copy(p); }
  }
  copy(p: any): void {
    navigator.clipboard?.writeText(this.link(p)).then(() => this.say(this.i18n.t('community.copied')));
  }
  whatsapp(p: any): string { return 'https://wa.me/?text=' + encodeURIComponent(this.shareText(p) + ' ' + this.link(p)); }
  twitter(p: any): string { return 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(this.shareText(p)) + '&url=' + encodeURIComponent(this.link(p)); }
  facebook(p: any): string { return 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(this.link(p)); }

  ago(iso: string): string {
    const mins = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
    if (mins < 60) return `${mins}m`;
    if (mins < 1440) return `${Math.floor(mins / 60)}h`;
    return `${Math.floor(mins / 1440)}d`;
  }
}

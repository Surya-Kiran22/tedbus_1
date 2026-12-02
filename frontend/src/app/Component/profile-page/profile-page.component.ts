import { Component, OnInit } from '@angular/core';
import { BusService } from '../../service/bus.service';
import { Booking } from '../../model/booking.model';
import { AuthService } from '../../service/auth.service';
import { I18nService } from '../../service/i18n.service';
import { ThemeService } from '../../service/theme.service';

@Component({
  selector: 'app-profile-page',
  templateUrl: './profile-page.component.html',
  styleUrl: './profile-page.component.css'
})
export class ProfilePageComponent implements OnInit {
  selecteditem: string = 'trips';
  mytrip: Booking[] = [];
  loaded = false;

  constructor(
    private busbooking: BusService,
    public auth: AuthService,
    public i18n: I18nService,
    public theme: ThemeService
  ) {}

  handlelistitemclick(selected: string): void {
    this.selecteditem = selected;
  }

  ngOnInit(): void {
    // Signed-out visitors get a friendly message instead of a crash.
    const user = this.auth.user;
    if (!user) {
      this.loaded = true;
      return;
    }
    this.busbooking.getbusmongo(user._id).subscribe({
      next: (response: any) => {
        this.mytrip = response;
        this.loaded = true;
      },
      error: () => (this.loaded = true),
    });
  }

  changeLanguage(code: string): void {
    this.i18n.use(code);
    if (this.auth.isLoggedIn) this.auth.savePreferences({ language: code }).subscribe({ error: () => undefined });
  }

  setTheme(t: 'light' | 'dark'): void {
    this.theme.set(t);
    if (this.auth.isLoggedIn) this.auth.savePreferences({ theme: t }).subscribe({ error: () => undefined });
  }
}

import { Component, OnInit } from '@angular/core';
import { ThemeService } from './service/theme.service';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
})
export class AppComponent implements OnInit {
  title = 'TedBus';
  constructor(private theme: ThemeService) {}

  ngOnInit(): void {
    // Saved theme (or the OS preference, or light) is applied on every start and on every page.
    this.theme.init();
  }
}

import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { url } from '../../../config';

interface RouteRating { routeId: string; average: number | null; count: number; }

@Component({
  selector: 'app-header',
  templateUrl: './header.component.html',
  styleUrl: './header.component.css'
})
export class HeaderComponent implements OnInit {
  departure: string = ''
  arrival: string = ''
  date: string = ''
  rating: RouteRating | null = null;

  constructor(private route: ActivatedRoute, private http: HttpClient) {}

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      this.departure = params['departure']
      this.arrival = params['arrival']
      this.date = params['date']
      this.loadRating();
    });
  }

  /** Average rating of this route (reported/hidden reviews are already excluded by the API). */
  private loadRating(): void {
    this.rating = null;
    if (!this.departure || !this.arrival) return;
    this.http
      .get<RouteRating>(`${url}route-rating/${encodeURIComponent(this.departure)}/${encodeURIComponent(this.arrival)}`)
      .subscribe({ next: (r) => (this.rating = r), error: () => (this.rating = null) });
  }
}

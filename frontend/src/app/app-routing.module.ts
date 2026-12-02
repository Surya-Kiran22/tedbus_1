import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { LandingPageComponent } from './Component/landing-page/landing-page.component';
import { SelectbusPageComponent } from './Component/selectbus-page/selectbus-page.component';
import { PaymentPageComponent } from './Component/payment-page/payment-page.component';
import { ProfilePageComponent } from './Component/profile-page/profile-page.component';
import { CommunityComponent } from './Component/community/community.component';
import { UserActivityComponent } from './Component/community/user-activity.component';
import { ModerationComponent } from './Component/moderation/moderation.component';
import { NotificationsComponent } from './Component/notifications/notifications.component';
import { RoutePlannerComponent } from './Component/route-planner/route-planner.component';
import { ReviewsComponent } from './Component/reviews/reviews.component';
import { RouteReviewsComponent } from './Component/reviews/route-reviews.component';

const routes: Routes = [
  { path: '', component: LandingPageComponent },
  { path: 'select-bus', component: SelectbusPageComponent },
  { path: 'payment', component: PaymentPageComponent },
  { path: 'profile', component: ProfilePageComponent },
  { path: 'community', component: CommunityComponent },
  { path: 'community/user/:id', component: UserActivityComponent },
  { path: 'moderation', component: ModerationComponent },
  { path: 'notifications', component: NotificationsComponent },
  { path: 'planner', component: RoutePlannerComponent },
  { path: 'reviews', component: ReviewsComponent },
  { path: 'route-reviews/:id', component: RouteReviewsComponent },
  { path: '**', redirectTo: '' },
];

@NgModule({
  imports: [RouterModule.forRoot(routes, { scrollPositionRestoration: 'top' })],
  exports: [RouterModule],
})
export class AppRoutingModule {}

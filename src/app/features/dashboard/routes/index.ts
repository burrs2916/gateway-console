import { Routes } from '@angular/router';
import { DashboardComponent } from '../dashboard.component';

export const dashboardRoutes: Routes = [
  {
    path: '',
    component: DashboardComponent,
    title: '仪表盘'
  }
];

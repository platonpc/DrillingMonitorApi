import { Routes } from '@angular/router';
import { authGuard } from './guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./components/login/login.component').then(m => m.LoginComponent)
  },
  {
    path: 'reports',
    canActivate: [authGuard],
    loadComponent: () => import('./components/reports/reports.component').then(m => m.ReportsComponent)
  },
  {
    path: 'charts',
    canActivate: [authGuard],
    loadComponent: () => import('./components/charts/charts.component').then(m => m.ChartsComponent)
  },
  {
    path: 'wells',
    canActivate: [authGuard],
    loadComponent: () => import('./components/wells/wells.component').then(m => m.WellsComponent)
  },
  {
    path: 'measurements',
    canActivate: [authGuard],
    loadComponent: () => import('./components/measurements/measurements.component').then(m => m.MeasurementsComponent)
  },
  {
    path: 'forecasts',
    canActivate: [authGuard],
    loadComponent: () => import('./components/forecasts/forecasts.component').then(m => m.ForecastsComponent)
  },
  { path: '', redirectTo: 'reports', pathMatch: 'full' },
  { path: '**', redirectTo: 'reports' }
];

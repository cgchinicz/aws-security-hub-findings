import { Routes } from '@angular/router';
import { AuthGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: '',
    redirectTo: '/findings',
    pathMatch: 'full'
  },
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login.component').then(m => m.LoginComponent)
  },
  {
    path: 'callback',
    loadComponent: () => import('./features/auth/callback.component').then(m => m.CallbackComponent)
  },
  {
    path: 'findings',
    loadComponent: () => import('./features/findings/findings-dashboard.component').then(m => m.FindingsDashboardComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'findings/:id',
    loadComponent: () => import('./features/findings/finding-detail-redesigned.component').then(m => m.FindingDetailRedesignedComponent),
    canActivate: [AuthGuard]
  },
  {
    path: 'open-cases',
    loadComponent: () => import('./features/findings/open-cases.component').then(m => m.OpenCasesComponent),
    canActivate: [AuthGuard]
  },
  {
    path: '**',
    redirectTo: '/findings'
  }
];
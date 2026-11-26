import { Routes } from '@angular/router';
import { AdminLayout } from '@theme/admin-layout/admin-layout';
import { Home } from './routes/home/home';

export const routes: Routes = [
  {
    path: '',
    component: AdminLayout,
    children: [
      { path: '', redirectTo: 'home', pathMatch: 'full' },
      { path: 'home', component: Home },
    ],
  },
  { path: '**', redirectTo: 'home' },
];

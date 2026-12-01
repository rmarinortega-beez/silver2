import { Routes } from '@angular/router';
import { AdminLayout } from '@theme/admin-layout/admin-layout';
import { Concord } from './routes/concord/concord';
import { Home } from './routes/home/home';
import { Milestones } from './routes/milestones/milestones';
import { Mj } from './routes/mj/mj';
import { Murray } from './routes/murray/murray';
import { PersonalPlanning } from './routes/personal-planning/personal-planning';
import { Rally } from './routes/rally/rally';
import { Reminders } from './routes/reminders/reminders';

export const routes: Routes = [
  {
    path: '',
    component: AdminLayout,
    children: [
      { path: '', redirectTo: 'home', pathMatch: 'full' },
      { path: 'home', component: Home },
      { path: 'milestones', component: Milestones },
      { path: 'concord', component: Concord },
      { path: 'mj', component: Mj },
      { path: 'murray', component: Murray },
      { path: 'personal-planning', component: PersonalPlanning },
      { path: 'rally', component: Rally },
      { path: 'reminders', component: Reminders },
    ],
  },
  { path: '**', redirectTo: 'home' },
];

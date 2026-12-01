import { Routes } from '@angular/router';
import { AdminLayout } from '@theme/admin-layout/admin-layout';
import { Concord } from './routes/concord/concord';
import { Bolt } from './routes/bolt/bolt';
import { BoltPrompts } from './routes/bolt/bolt-prompts';
import { Features } from './routes/features/features';
import { Home } from './routes/home/home';
import { Imports } from './routes/imports/imports';
import { Milestones } from './routes/milestones/milestones';
import { Mj } from './routes/mj/mj';
import { Murray } from './routes/murray/murray';
import { PersonalPlanning } from './routes/personal-planning/personal-planning';
import { Rally } from './routes/rally/rally';
import { RallyAdministration } from './routes/rally-administration/rally-administration';
import { ReleasePlanning } from './routes/release-planning/release-planning';
import { Reminders } from './routes/reminders/reminders';

export const routes: Routes = [
  {
    path: '',
    component: AdminLayout,
    children: [
      { path: '', redirectTo: 'home', pathMatch: 'full' },
      { path: 'home', component: Home },
      { path: 'imports', component: Imports },
      { path: 'milestones', component: Milestones },
      { path: 'concord', component: Concord },
      { path: 'bolt', component: Bolt },
      { path: 'bolt/prompts', component: BoltPrompts },
      { path: 'features', component: Features },
      { path: 'mj', component: Mj },
      { path: 'murray', component: Murray },
      { path: 'personal-planning', component: PersonalPlanning },
      { path: 'rally', component: Rally },
      { path: 'rally-administration', component: RallyAdministration },
      { path: 'release-planning', component: ReleasePlanning },
      { path: 'reminders', component: Reminders },
    ],
  },
  { path: '**', redirectTo: 'home' },
];

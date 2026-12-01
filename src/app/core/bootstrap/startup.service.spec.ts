import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { MenuService } from './menu.service';
import { StartupService } from './startup.service';

describe('StartupService', () => {
  it('initializes local navigation without authentication or HTTP', async () => {
    TestBed.configureTestingModule({ providers: [StartupService] });

    const startup = TestBed.inject(StartupService);
    const menuService = TestBed.inject(MenuService);

    startup.load();

    const menu = await firstValueFrom(menuService.getAll());

    expect(menu).toEqual([
      { route: 'home', name: 'menu.home', type: 'link', icon: 'home' },
      { route: 'milestones', name: 'menu.milestones', type: 'link', icon: 'flag' },
      { route: 'concord', name: 'menu.concord', type: 'link', icon: 'description' },
      { route: 'mj', name: 'menu.mj', type: 'link', icon: 'account_tree' },
      { route: 'murray', name: 'menu.murray', type: 'link', icon: 'hub' },
      {
        route: 'personal-planning',
        name: 'menu.personalPlanning',
        type: 'link',
        icon: 'checklist',
      },
      { route: 'rally', name: 'menu.rally', type: 'link', icon: 'view_kanban' },
      { route: 'reminders', name: 'menu.reminders', type: 'link', icon: 'notifications' },
    ]);
  });
});

import { Service, inject } from '@angular/core';
import { Menu, MenuService } from './menu.service';

@Service()
export class StartupService {
  private readonly menuService = inject(MenuService);

  /**
   * Initialize local navigation without requiring authentication or a backend.
   */
  load() {
    const menu: Menu[] = [
      { route: 'home', name: 'home', type: 'link', icon: 'home' },
      { route: 'milestones', name: 'milestones', type: 'link', icon: 'flag' },
      { route: 'concord', name: 'concord', type: 'link', icon: 'description' },
      { route: 'mj', name: 'mj', type: 'link', icon: 'account_tree' },
      { route: 'murray', name: 'murray', type: 'link', icon: 'hub' },
      { route: 'personal-planning', name: 'personalPlanning', type: 'link', icon: 'checklist' },
      { route: 'rally', name: 'rally', type: 'link', icon: 'view_kanban' },
      { route: 'reminders', name: 'reminders', type: 'link', icon: 'notifications' },
    ];
    this.menuService.addNamespace(menu, 'menu');
    this.menuService.set(menu);
  }
}

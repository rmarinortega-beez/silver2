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
      { route: 'imports', name: 'imports', type: 'link', icon: 'upload_file' },
      { route: 'milestones', name: 'milestones', type: 'link', icon: 'flag' },
      { route: 'concord', name: 'concord', type: 'link', icon: 'description' },
      { route: 'bolt', name: 'bolt', type: 'link', icon: 'bolt' },
      { route: 'features', name: 'features', type: 'link', icon: 'view_kanban' },
      { route: 'mj', name: 'mj', type: 'link', icon: 'account_tree' },
      { route: 'murray', name: 'murray', type: 'link', icon: 'hub' },
      { route: 'personal-planning', name: 'personalPlanning', type: 'link', icon: 'checklist' },
      { route: 'rally', name: 'rally', type: 'link', icon: 'view_kanban' },
      {
        route: 'rally-administration',
        name: 'rallyAdministration',
        type: 'link',
        icon: 'settings',
      },
      { route: 'release-planning', name: 'releasePlanning', type: 'link', icon: 'rocket_launch' },
      { route: 'reminders', name: 'reminders', type: 'link', icon: 'notifications' },
    ];
    this.menuService.addNamespace(menu, 'menu');
    this.menuService.set(menu);
  }
}

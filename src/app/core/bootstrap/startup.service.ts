import { Service, inject } from '@angular/core';
import { Menu, MenuService } from './menu.service';

@Service()
export class StartupService {
  private readonly menuService = inject(MenuService);

  /**
   * Initialize local navigation without requiring authentication or a backend.
   */
  load() {
    const menu: Menu[] = [{ route: 'home', name: 'home', type: 'link', icon: 'home' }];
    this.menuService.addNamespace(menu, 'menu');
    this.menuService.set(menu);
  }
}

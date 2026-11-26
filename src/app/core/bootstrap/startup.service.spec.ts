import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { MenuService } from './menu.service';
import { StartupService } from './startup.service';

describe('StartupService', () => {
  it('initializes the local Home navigation without authentication or HTTP', async () => {
    TestBed.configureTestingModule({ providers: [StartupService] });

    const startup = TestBed.inject(StartupService);
    const menuService = TestBed.inject(MenuService);

    startup.load();

    const menu = await firstValueFrom(menuService.getAll());

    expect(menu).toEqual([{ route: 'home', name: 'menu.home', type: 'link', icon: 'home' }]);
  });
});

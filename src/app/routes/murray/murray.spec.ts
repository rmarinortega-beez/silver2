import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { vi } from 'vitest';

import { MURRAY_BUNDLE_LOADER, Murray } from './murray';
import { environment } from '@env/environment';

describe('Murray', () => {
  let fixture: ComponentFixture<Murray>;
  let component: Murray;
  let loadBundle: ReturnType<typeof vi.fn>;
  let destroyMount: ReturnType<typeof vi.fn>;
  let mountMurrayApp: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    destroyMount = vi.fn();
    mountMurrayApp = vi.fn().mockReturnValue({ destroy: destroyMount });
    loadBundle = vi.fn().mockResolvedValue({ mountMurrayApp });

    TestBed.configureTestingModule({
      imports: [Murray],
      providers: [
        provideTranslateService(),
        { provide: MURRAY_BUNDLE_LOADER, useValue: loadBundle },
      ],
    });
    fixture = TestBed.createComponent(Murray);
    component = fixture.componentInstance;
  });

  it('loads and mounts the local bundle with the configured API URL', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    expect(loadBundle).toHaveBeenCalledTimes(1);
    expect(mountMurrayApp).toHaveBeenCalledWith(
      fixture.nativeElement.querySelector('.murray-page__mount'),
      { apiBaseUrl: environment.murrayApiUrl }
    );
    expect(component.loading()).toBe(false);
    expect(component.error()).toBe('');
  });

  it('destroys the embedded app when the route component is destroyed', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.destroy();

    expect(destroyMount).toHaveBeenCalledTimes(1);
  });

  it('shows a recoverable error and retries bundle loading', async () => {
    loadBundle
      .mockRejectedValueOnce(new Error('Bundle unavailable'))
      .mockResolvedValueOnce({ mountMurrayApp });
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.loading()).toBe(false);
    expect(fixture.nativeElement.querySelector('[role="alert"]')).not.toBeNull();
    expect(mountMurrayApp).not.toHaveBeenCalled();

    fixture.nativeElement.querySelector('button').click();
    await fixture.whenStable();

    expect(loadBundle).toHaveBeenCalledTimes(2);
    expect(mountMurrayApp).toHaveBeenCalledTimes(1);
    expect(component.error()).toBe('');
    consoleError.mockRestore();
  });

  it('ignores an older bundle load when a newer mount request completes first', async () => {
    let resolveOlderLoad!: (module: { mountMurrayApp: typeof mountMurrayApp }) => void;
    loadBundle.mockImplementationOnce(
      () =>
        new Promise(resolve => {
          resolveOlderLoad = resolve;
        })
    );

    fixture.detectChanges();
    await Promise.resolve();
    await component.mount();
    resolveOlderLoad({ mountMurrayApp });
    await fixture.whenStable();

    expect(mountMurrayApp).toHaveBeenCalledTimes(1);
    expect(component.loading()).toBe(false);
  });

  it('does not mount the bundle if the component is destroyed while loading', async () => {
    let resolveLoad!: (module: { mountMurrayApp: typeof mountMurrayApp }) => void;
    loadBundle.mockImplementationOnce(
      () =>
        new Promise(resolve => {
          resolveLoad = resolve;
        })
    );

    fixture.detectChanges();
    await Promise.resolve();
    fixture.destroy();
    resolveLoad({ mountMurrayApp });
    await Promise.resolve();
    await Promise.resolve();

    expect(mountMurrayApp).not.toHaveBeenCalled();
  });
});

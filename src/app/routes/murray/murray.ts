import {
  AfterViewInit,
  Component,
  ElementRef,
  InjectionToken,
  OnDestroy,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { environment } from '@env/environment';

interface MurrayMountHandle {
  destroy(): void;
}

interface MurrayModule {
  mountMurrayApp(container: HTMLElement, options: { apiBaseUrl: string }): MurrayMountHandle;
}

type MurrayBundleLoader = () => Promise<MurrayModule>;

export const MURRAY_BUNDLE_LOADER = new InjectionToken<MurrayBundleLoader>('MURRAY_BUNDLE_LOADER', {
  providedIn: 'root',
  factory: () => async () => {
    const bundleUrl = new URL('/murray/murray-app.js', document.baseURI).href;
    return (await import(/* @vite-ignore */ bundleUrl)) as MurrayModule;
  },
});

@Component({
  selector: 'app-murray',
  template: `
    <section class="murray-page" aria-labelledby="murray-title">
      <header class="murray-page__header">
        <div>
          <p class="murray-page__eyebrow">{{ 'murray.eyebrow' | translate }}</p>
          <h1 id="murray-title">{{ 'murray.title' | translate }}</h1>
          <p>{{ 'murray.description' | translate }}</p>
        </div>
        @if (error()) {
          <button matButton="outlined" type="button" (click)="mount()">
            {{ 'murray.retry' | translate }}
          </button>
        }
      </header>
      @if (loading()) {
        <div class="murray-page__status" role="status">
          <mat-spinner diameter="32" />
          <span>{{ 'murray.loading' | translate }}</span>
        </div>
      }
      @if (error()) {
        <p class="murray-page__error" role="alert">{{ error() }}</p>
      }
      <div #mountPoint class="murray-page__mount" [hidden]="loading() || error()"></div>
    </section>
  `,
  styles: `
    :host {
      display: block;
      min-height: 100%;
    }

    .murray-page {
      display: flex;
      min-height: calc(100dvh - 9rem);
      flex-direction: column;
      gap: 1rem;
    }

    .murray-page__header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
    }

    .murray-page__header h1,
    .murray-page__header p {
      margin: 0;
    }

    .murray-page__eyebrow {
      color: var(--mat-sys-primary);
      font-size: 0.75rem;
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }

    .murray-page__status {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      min-height: 12rem;
      justify-content: center;
    }

    .murray-page__error {
      color: var(--mat-sys-error);
    }

    .murray-page__mount {
      display: block;
      flex: 1;
      min-height: 34rem;
      overflow: hidden;
      border-radius: 0.75rem;
    }

    @media (max-width: 599px) {
      .murray-page {
        min-height: calc(100dvh - 7rem);
      }
    }
  `,
  imports: [MatButtonModule, MatProgressSpinnerModule, TranslatePipe],
})
export class Murray implements AfterViewInit, OnDestroy {
  @ViewChild('mountPoint', { static: true }) private readonly mountPoint!: ElementRef<HTMLElement>;

  readonly loading = signal(true);
  readonly error = signal('');

  private readonly translate = inject(TranslateService);
  private readonly loadBundle = inject(MURRAY_BUNDLE_LOADER);
  private mountedApp?: MurrayMountHandle;
  private destroyed = false;
  private mountRequest = 0;

  ngAfterViewInit(): void {
    void this.mount();
  }

  async mount(): Promise<void> {
    const requestId = ++this.mountRequest;
    this.loading.set(true);
    this.error.set('');
    try {
      const murrayModule = await this.loadBundle();
      if (this.destroyed || requestId !== this.mountRequest) return;
      this.mountedApp?.destroy();
      this.mountedApp = murrayModule.mountMurrayApp(this.mountPoint.nativeElement, {
        apiBaseUrl: environment.murrayApiUrl,
      });
      this.loading.set(false);
    } catch (error) {
      if (this.destroyed || requestId !== this.mountRequest) return;
      console.error('Could not load the embedded Murray bundle.', error);
      this.loading.set(false);
      this.error.set(this.translate.instant('murray.errors.load'));
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.mountRequest++;
    this.mountedApp?.destroy();
  }
}

import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { environment } from '@env/environment';

interface MjMountHandle {
  destroy(): void;
}

interface MjModule {
  mountMjApp(
    container: HTMLElement,
    options: { apiBaseUrl: string; persistTheme: boolean; theme: 'system' }
  ): MjMountHandle;
}

@Component({
  selector: 'app-mj',
  template: `
    <section class="mj-page" aria-labelledby="mj-title">
      <header class="mj-page__header">
        <div>
          <p class="mj-page__eyebrow">{{ 'mj.eyebrow' | translate }}</p>
          <h1 id="mj-title">{{ 'mj.title' | translate }}</h1>
          <p>{{ 'mj.description' | translate }}</p>
        </div>
        @if (error()) {
          <button matButton="outlined" type="button" (click)="mount()">
            {{ 'mj.retry' | translate }}
          </button>
        }
      </header>
      @if (loading()) {
        <div class="mj-page__status" role="status">
          <mat-spinner diameter="32" />
          <span>{{ 'mj.loading' | translate }}</span>
        </div>
      }
      @if (error()) {
        <p class="mj-page__error" role="alert">{{ error() }}</p>
      }
      <div #mountPoint class="mj-page__mount" [hidden]="loading() || error()"></div>
    </section>
  `,
  styles: `
    :host {
      display: block;
      min-height: 100%;
    }

    .mj-page {
      display: flex;
      min-height: calc(100dvh - 9rem);
      flex-direction: column;
      gap: 1rem;
    }

    .mj-page__header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
    }

    .mj-page__header h1,
    .mj-page__header p {
      margin: 0;
    }

    .mj-page__eyebrow {
      color: var(--mat-sys-primary);
      font-size: 0.75rem;
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }

    .mj-page__status {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      min-height: 12rem;
      justify-content: center;
    }

    .mj-page__error {
      color: var(--mat-sys-error);
    }

    .mj-page__mount {
      display: block;
      flex: 1;
      min-height: 32rem;
      overflow: auto;
      border-radius: 0.75rem;
    }

    @media (max-width: 599px) {
      .mj-page {
        min-height: calc(100dvh - 7rem);
      }
    }
  `,
  imports: [MatButtonModule, MatProgressSpinnerModule, TranslatePipe],
})
export class Mj implements AfterViewInit, OnDestroy {
  @ViewChild('mountPoint', { static: true }) private readonly mountPoint!: ElementRef<HTMLElement>;

  readonly loading = signal(true);
  readonly error = signal('');

  private readonly translate = inject(TranslateService);
  private mountedApp?: MjMountHandle;
  private cssLink?: HTMLLinkElement;
  private destroyed = false;

  ngAfterViewInit(): void {
    void this.mount();
  }

  async mount(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      this.loadStylesheet();
      const bundleUrl = new URL('/mj-app/mj-app.js', document.baseURI).href;
      const mjModule = (await import(/* @vite-ignore */ bundleUrl)) as MjModule;
      if (this.destroyed) return;
      this.mountedApp = mjModule.mountMjApp(this.mountPoint.nativeElement, {
        apiBaseUrl: environment.mjApiUrl,
        persistTheme: false,
        theme: 'system',
      });
      this.loading.set(false);
    } catch (error) {
      if (this.destroyed) return;
      console.error('Could not load the embedded MJ bundle.', error);
      this.loading.set(false);
      this.error.set(this.translate.instant('mj.errors.load'));
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.mountedApp?.destroy();
    this.cssLink?.remove();
  }

  private loadStylesheet(): void {
    if (document.querySelector('link[data-mj-styles]')) return;
    this.cssLink = document.createElement('link');
    this.cssLink.rel = 'stylesheet';
    this.cssLink.href = '/mj-app/mj-app.css';
    this.cssLink.dataset['mjStyles'] = 'true';
    document.head.append(this.cssLink);
  }
}

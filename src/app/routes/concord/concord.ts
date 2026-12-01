import { Component } from '@angular/core';

@Component({
  selector: 'app-concord',
  template: `
    <section class="concord-page">
      <iframe
        class="concord-frame"
        src="/concord-app/index.html"
        title="Concord OpenAPI editor"
        allow="fullscreen"
      ></iframe>
    </section>
  `,
  styles: `
    :host {
      --concord-topmenu-height: 0px;

      display: block;
      height: 100%;
      min-height: calc(
        100dvh - var(--mat-toolbar-standard-height, 4rem) - var(--gutter, 1rem) - var(
            --concord-topmenu-height
          )
      );
    }

    .concord-page {
      height: 100%;
      min-height: inherit;
      background: var(--mat-sys-surface, #fff);
    }

    .concord-frame {
      display: block;
      width: 100%;
      height: 100%;
      min-height: inherit;
      border: 0;
    }

    :host-context(.matero-navbar-top) {
      --concord-topmenu-height: 3.5rem;
    }

    @media (max-width: 599px) {
      :host {
        min-height: calc(
          100dvh - var(--mat-toolbar-mobile-height, 3.5rem) - var(--gutter, 1rem) - var(
              --concord-topmenu-height
            )
        );
      }
    }
  `,
})
export class Concord {}

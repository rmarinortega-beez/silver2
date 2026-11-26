# Silver2

Silver2 is a clean, reusable Angular starter based on the open-source Ng-Matero template. It keeps the original responsive application layout, theming, shared infrastructure, Angular Material, and Ng-Matero Material Extensions while providing one empty Home page as the starting canvas. It is not a business application.

## Technology

Versions are pinned by `yarn.lock`. The source baseline is Ng-Matero `v22.0.0` (`d351bf5957d8c6dc9eca79d0c9b260c5b8d07822`).

| Technology | Resolved version |
| --- | ---: |
| Angular / Angular CLI | 22.2.1 |
| Angular Material / CDK | 22.2.1 |
| Ng-Matero Material Extensions | 22.1.0 |
| Ng-Matero Extensions date-fns adapter | 22.0.0 |
| TypeScript | 6.0.3 |
| RxJS | 7.8.2 |

Other retained libraries include Formly, ngx-translate, ngx-permissions, date-fns, ngx-progressbar, and screenfull. The demo-only in-memory API, Ng-Matero package-generation/release tooling, and automatic GitHub Pages deployment have been removed.

## Requirements and commands

- Node.js `^22.22.3`, `^24.15.0`, or `>=26.0.0` (Angular 22 requirement).
- Yarn Classic `1.22.x`.

```sh
yarn install --frozen-lockfile
yarn start
yarn build
yarn test:ci
yarn lint
```

The development server is available at `http://localhost:4200/`. To run the end-to-end suite, install the configured Playwright browsers with `yarn playwright install` and use `yarn e2e`.

## Source layout

```text
src/
├── app/
│   ├── core/             # Authentication, bootstrap, interceptors, app settings
│   ├── routes/home/      # The single starter page
│   ├── shared/           # Generic components, directives, pipes, services and utilities
│   └── theme/            # Admin/auth layouts, header, navigation and theme customizer
├── environments/         # Build environment configuration
├── styles/               # Global themes, colors, grid, helpers and Material overrides
└── index.html
public/
├── fonts/                # Local Material Icons assets
└── i18n/                 # English, Simplified Chinese and Traditional Chinese
```

## Architecture and common tasks

- **Pages:** add a page under `src/app/routes/<feature>/`, then register its route as a child of `AdminLayout` in `src/app/app.routes.ts`.
- **Navigation:** add a typed `Menu` entry in `StartupService.load()` and its `menu.*` translations in `public/i18n/`. The starter currently initializes one local `home` entry without a backend call.
- **Themes:** `SettingsService` applies the existing Ng-Matero light, dark and system themes. The layout customizer persists settings locally; global theme tokens and Material styles live under `src/styles/`.
- **Angular Material:** import only the Material modules/components needed by each standalone component.
- **Ng-Matero Material Extensions:** import from `@ng-matero/extensions/*`; configure global adapters/providers in `src/app/app.config.ts`. Date-time and drawer integration are retained.
- **Shared code:** place reusable cross-feature components and services under `src/app/shared/`; keep app bootstrap and cross-cutting concerns in `src/app/core/`.

## Origin, reference and licensing

- Upstream: [ng-matero/ng-matero](https://github.com/ng-matero/ng-matero), tag `v22.0.0`, commit `d351bf5957d8c6dc9eca79d0c9b260c5b8d07822`.
- Local read-only-by-convention reference clone: `/Users/rmarin/.nexus/references/ng-matero`.
- The reference and Silver2 are independent Git clones. Silver2 has no remote configured.
- The upstream MIT `LICENSE` and required copyright notice are retained. Third-party dependencies remain subject to their own licenses.

## License

See [`LICENSE`](LICENSE) for the Ng-Matero MIT license and copyright notice.

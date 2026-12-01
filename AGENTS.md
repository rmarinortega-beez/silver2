# Silver2 agent guide

## Purpose

Silver2 is a growing business application built from a clean Ng-Matero baseline. The separate Ng-Matero checkout remains a reference; Silver2 may add business capabilities while preserving the template's standalone Angular architecture and reusable infrastructure.

## Architecture to preserve

- Keep Angular standalone components and the Ng-Matero separation between `core/`, `shared/`, `routes/`, and `theme/`.
- Keep `AdminLayout` as the application shell, including its responsive header, side navigation, and theme support.
- Keep routing feature-oriented and backend-independent unless a feature explicitly requires a backend.
- Put cross-cutting bootstrapping, authentication, interceptors, and settings in `src/app/core/`.
- Put reusable, feature-neutral components, directives, pipes, services, and utilities in `src/app/shared/`.
- Put page-specific code in `src/app/routes/<feature>/`.
- Keep global styles, palettes, and Angular Material customizations in `src/styles/`.
- Do not add dependencies on the Ng-Matero reference checkout or other workspace projects. Do not add symlinks, a backend requirement, or new remotes.
- Preserve upstream license notices and attribution.

## Library selection

Before building a visual component from scratch, check in this order:

1. Angular Material.
2. Ng-Matero Material Extensions.
3. Reusable components already present in Silver2.
4. The examples in the local Ng-Matero reference checkout.

Prefer these existing capabilities over duplicating functionality. Material Extensions must remain installed and usable even when its demo pages are absent.

## Adding functionality

- Add a page under `src/app/routes/` and register it in `src/app/app.routes.ts`.
- Add a navigation entry in `StartupService.load()` and localized text under `menu.*` in every supported `public/i18n/` file.
- Keep navigation and Home local; do not introduce fake users, mock data, external requests, or authentication gates for Home.
- Add tests with behavior changes, and keep global styles responsive and compatible with both existing themes.
- Use the established TypeScript, ESLint, Stylelint, Angular, and Yarn Classic conventions. Keep dependency versions compatible with the Angular version in `yarn.lock`.
- Update `README.md` when commands, architecture, dependencies, or setup expectations change.

## Reference checkout

The local Ng-Matero reference checkout is checked out at the same source commit recorded in `README.md`. Consult it to understand existing Ng-Matero layouts, components, theming, routing, or Material Extensions usage. Treat it as a source of examples only; do not import from it, modify it as part of Silver2 work, or rely on it at runtime.

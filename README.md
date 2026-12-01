# Silver2

Silver2 is a business application built on the open-source Ng-Matero Angular template. It retains the responsive application shell, theming, shared infrastructure, Angular Material, and Ng-Matero Material Extensions while adding capabilities as feature routes.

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

The canonical loopback origin is `http://localhost:4200/` in development and for the packaged static build. The equivalent explicit IPv4 alias `http://127.0.0.1:4200/` is also allowlisted where a browser opens that address directly. Development binds only to `127.0.0.1`; run `yarn build` followed by `yarn serve:dist` to serve `dist/silver2/browser` on that same port. The static server accepts only GET/HEAD, serves SPA routes with `index.html`, rejects path traversal, and does not proxy or mutate backend requests. To run the end-to-end suite, install the configured Playwright browsers with `yarn playwright install` and use `yarn e2e`.

## Source layout

```text
src/
├── app/
│   ├── core/             # Authentication, bootstrap, interceptors, app settings
│   ├── routes/           # Feature pages, including Home, Concord and Warren integrations
│   ├── shared/           # Generic components, directives, pipes, services and utilities
│   └── theme/            # Admin/auth layouts, header, navigation and theme customizer
├── environments/         # Build environment configuration
├── styles/               # Global themes, colors, grid, helpers and Material overrides
└── index.html
public/
├── fonts/                # Local Material Icons assets
└── i18n/                 # English, Simplified Chinese and Traditional Chinese
```

Concord is integrated as a self-contained local application under `public/concord-app/`, hosted by the Angular `concord` route. This boundary preserves Concord's tested workflows and isolates its existing DOM and CSS from Silver2's component tree; no network service or additional Angular dependency is required. The imported snapshot is from `SergioCantons/Concord` commit `2cdd19a913746da46a7328578020fa0f1af17d81`; its source repository remains the development and test reference.

The header includes Silver2's global notification center. It currently adapts Warren's work-item notification API (`GET` and mark-read `PATCH`) and polls it while the application is running. Personal Planning integrates Warren tasks, captures, workflow states, comments, archived tasks, and a separate AI task-proposal review panel. Silver2 supports personal task create/edit/state/archive/restore, capture/create/triage/dismiss/restore, private comment CRUD, and planning preference updates. Proposal approve/reject actions require a separate explicit confirmation; Warren revalidates pending status and the target task before applying a proposal. Rally-story writes remain outside this page. The Reminders route manages personal reminders through Warren's `/api/personal-planning/reminders` API; Warren owns schedules and state and invokes Parker through its existing backend client. The browser never calls Parker's CLI. Warren runs at `http://127.0.0.1:38473`; the backend must be running and explicitly allow the Silver2 origin through CORS. Both exact Silver2 loopback spellings (`localhost:4200` and `127.0.0.1:4200`) are enabled on Bolt, MJ REST and Murray REST; existing Warren routes retain their narrower per-controller method/route policies. These are local browser CORS controls, not authentication or authorization. Change service origins only in the appropriate environment files.

The Bolt routes port Warren's development-run and prompt-scheduler interfaces, including workspace/repository allowlists, live job progress, recurring prompts, cancellation, and plan-hash-bound separate confirmations. Silver2 calls the existing Warren `/api/bolt` API at `http://127.0.0.1:38473`; Warren remains the owner of the scheduler, job state, prompts, runner and Rally credentials. The backend must be running and `WARREN_BOLT_ENABLED=true` must be explicitly configured before execution operations are available. Confirmations remain separate and tied to the exact plan hash and action. These operations can trigger external repository or Rally effects; frontend tests use mocks and do not run jobs or contact Rally.

MJ is mounted inside the Silver2 route at `/mj`; its self-contained Vite library bundle and stylesheet are vendored under `public/mj-app/`, and its API client targets the configured MJ backend at `http://127.0.0.1:51937`. To refresh the embedded snapshot after changing MJ, run `npm run build:embed` in the MJ checkout and copy `dist-embed/mj-app.js` and `dist-embed/mj-app.css` into `public/mj-app/`. The embedded bundle has no runtime dependency on the MJ frontend checkout or its Vite server. The MJ backend must be started separately and remains loopback-bound.

Murray is mounted inside the Silver2 route at `/murray`, with its React styles isolated in a Shadow DOM root. Its self-contained bundle and code-layout chunk are vendored under `public/murray/`; to refresh, run `npm run build:embed` in `09_MURRAY/frontend` and copy the generated `dist-embed/*` files there. The mounted API client targets the configured Murray service at `http://127.0.0.1:8080`. Its REST API accepts only the explicit Silver2 browser origins by default. Murray remains a separate service with its existing filesystem allowlist and PostgreSQL requirements. Missing local services must be reported by their feature UI rather than taking down the Silver2 shell.

The Rally route loads Warren-configured projects and teams, then displays Feature groups and User Stories with project, text, state, and assignee filters. Its optional dashboard cards include team-member workload, Unassigned work, project metrics, Stories by state, and Stale Stories; visibility, card order, and stale-card filters are stored locally per project. The dedicated Features route adds list/board views, combined filters for Story state, assignee, Feature progress and milestones, Story detail, JSON export, and state updates with explicit confirmation. Story edits explicitly confirm before Silver2 sends a `PATCH` to Warren; only changed fields are sent. The editor covers title, description, notes, schedule state, estimate, blocked/ready flags, acceptance criteria, and owner. Story details can search and update Milestone associations, and load related Tasks for editing name, state, description, notes, or owner after explicit confirmation; only changed fields are sent. Warren validates allowed fields, field values, configured Rally owners, and that each Task belongs to the selected Story/project before forwarding a change. Story details also let users mark/unmark Warren's TST/PRE/PRO deployment tracking; after marking PRO, Silver2 separately asks before changing the Rally Story state to Accepted. Warren's Feature-groups GET also records local story observations in Warren; it does not write to Rally.

The Rally settings route manages the organization connection, write-only API key, encryption-key rotation, configured project mappings, teams, people, and team membership through Warren. The Markdown imports route parses and validates Warren inbox documents, lets the user edit Story/Task/Milestone/owner fields, preview, save a draft, and explicitly confirm publication. CREATE uses the Warren import publication endpoint; UPDATE uses the configured-project Story content endpoint. Release Planning creates and manages packages, exports their JSON manifest, and requires separate confirmation for recording a deployment and (for PRO) updating Stories to Accepted. Warren records release status but does not run deployment pipelines. These flows are supported by the `yaml` parser dependency and use the exact Silver2 loopback origins on Warren's required CORS handlers. Unit and integration coverage uses mocks/preflight and does not constitute acceptance against a running Warren or Rally service. Architecture and custom palette editing remain excluded from Silver2's Warren scope.

The Milestones route searches Milestones and User Stories in the selected Warren-configured Rally project and displays linked Stories. Linking or unlinking a Story requires an explicit native modal confirmation. Before a confirmed change, Silver2 reads that Story's current Milestones and preserves unrelated associations; Warren validates the Story and Milestone against the configured project before forwarding the replacement to Rally. CORS is limited to the exact Silver2 loopback origins and only the search/association GETs plus the dedicated Story-Milestone PUT. Tests use HTTP mocks and do not write to Rally.

## Architecture and common tasks

Project planning documents originally maintained in Pandora are mirrored under [`docs/pandora/`](docs/pandora/README.md). They preserve dated proposals and parity notes; the repository code and this README describe the current implementation.

- **Pages:** add a page under `src/app/routes/<feature>/`, then register its route as a child of `AdminLayout` in `src/app/app.routes.ts`.
- **Navigation:** add a typed `Menu` entry in `StartupService.load()` and its `menu.*` translations in every `public/i18n/` file. Navigation remains local and does not require a backend call.
- **Themes:** `SettingsService` applies the existing Ng-Matero light, dark and system themes. The layout customizer persists settings locally; global theme tokens and Material styles live under `src/styles/`.
- **Angular Material:** import only the Material modules/components needed by each standalone component.
- **Ng-Matero Material Extensions:** import from `@ng-matero/extensions/*`; configure global adapters/providers in `src/app/app.config.ts`. Date-time and drawer integration are retained.
- **Shared code:** place reusable cross-feature components and services under `src/app/shared/`; keep app bootstrap and cross-cutting concerns in `src/app/core/`.
- **Service integrations:** configure Warren, MJ, and Murray origins in `src/environments/`; do not embed credentials in the frontend. The notification center owns the global presentation while source services retain their notification data and read state.

## Origin, reference and licensing

- Upstream: [ng-matero/ng-matero](https://github.com/ng-matero/ng-matero), tag `v22.0.0`, commit `d351bf5957d8c6dc9eca79d0c9b260c5b8d07822`.
- The Ng-Matero reference checkout is local to the development workspace; Silver2 remains independent and has no runtime dependency on it.
- The upstream MIT `LICENSE` and required copyright notice are retained. Third-party dependencies remain subject to their own licenses.
- Concord's application and third-party notices are retained under `public/concord-app/`; see `public/concord-app/LICENSE`.

## License

See [`LICENSE`](LICENSE) for the Ng-Matero MIT license and copyright notice. The embedded Concord application retains its separate license notice at `public/concord-app/LICENSE`.

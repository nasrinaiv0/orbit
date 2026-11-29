# Orbit — Floating App Launcher

Local-first, modular web workspace with floating panels, dock/sidebar modes, workspace layouts, notes, tasks, timer and calculator. Native adapters are reference code, not shipping Android/iOS apps.

## Run
Node 22+, `npm ci --ignore-scripts`, `npm test`, `npm run build`. Serve the repository root with `npm run dev`, then visit `http://localhost:4173/apps/web/`. Serve `dist/` for deployment (Vercel configuration included).

## Architecture
- `apps/web`: HTML shell, styles, controller and local icons.
- `packages/core/src`: launch policy, bounded window geometry, validated local state, arithmetic parser and tokens.
- `packages/platform-adapters`: original native integration examples; not wired into web runtime.
- `tests`: Node regression tests. `docs/IMPLEMENTATION.md`: acceptance and gaps.

Web frames are candidates only: third-party sites may block embedding or require cookies unavailable to sandboxed frames. Use Open External. Web does not grant overlay permissions or enumerate installed apps. Android overlay requires native consent and implementation; iOS cannot host arbitrary third-party apps in Orbit windows. No backend, analytics or accounts are included. Workspace data is local browser storage, not encrypted storage; do not enter secrets.

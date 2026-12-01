# Orbit — Floating App Launcher

Local-first modular workspace with floating web panels, dock/sidebar modes, notes, tasks, timer, calculator and customizable layouts. TypeScript application code, Python build/test automation; essential Kotlin/Swift native bindings only.

## Build
Node 22+, Python 3.12+, `npm ci --ignore-scripts`, `npm test`, `npm run build`, `npm run dev`. Open http://localhost:4173/apps/web/. Build output is `dist/` (generated JavaScript only). `npm run typecheck` validates the full strict TypeScript application; `npm test` also compiles strict tests and rejects TypeScript suppressions and handwritten JavaScript.

## Native candidate
Run `python scripts/package_native.py` to create identical local assets. Android: JDK 17, Android SDK 36, Gradle 8.13; `gradle -p apps/android :app:assembleDebug`. iOS: macOS, Xcode, XcodeGen; `cd apps/ios && xcodegen generate` then open `Orbit.xcodeproj`. CI runs real browser and native acceptance; these projects are not approved shipping applications yet.

- `apps/web`: preserved interface and TypeScript controller.
- `packages/core/src`: typed launch policy, geometry, validated state, calculator and tokens.
- `apps/android`, `apps/ios`: native hosts for the shared compiled workspace.
- `scripts`, `tests`: Python automation and TypeScript regression tests.
- `docs/NATIVE_ACCEPTANCE.md`: scope, evidence, limitations and independent review instructions.

Web frames can be blocked by sites; use Open External. Android's picker opens launchable installed apps externally; neither iOS nor Android hosts arbitrary other apps in Orbit windows. Android floating edge is opt-in, permission-controlled, uses real pinned native components and still requires runtime acceptance; iOS has no third-party overlay. Local storage is not encrypted; no account/backend/analytics. Do not enter secrets. Store policy, native physical-device testing, signing, accessibility, icon assets and privacy review remain release blockers.

# Orbit foundation — implementation and review record

Baseline: uploaded orbit-launcher.zip, 18 entries. GitHub main initially contained only README.md. Preserve the supplied design and feature surface; split the monolithic document rather than replace it. No deployment or store publication authorized.

## Changes
- Shared core URL policy: credential-free HTTP(S), explicit deep-link opt-in, reject control characters, backslashes and unapproved schemes; HTTP external only. Frame allowability is a heuristic, not a guarantee.
- Shared bounded geometry and auto-tile with overlapping slots where the viewport cannot fit all panels. Existing controller still contains specialized layout logic requiring further consolidation.
- Schema-filtered local persistence; reject injected attribute values and malformed records. No encryption or cloud sync claim.
- Bounded arithmetic parser instead of Function. Sandboxed iframe without same-origin or popup capabilities; explicit external links.
- Browser permission toggles are workspace preferences, not OS permissions. No automatic native discovery. Default first workspace opens local notes and calculator.
- Extracted HTML, CSS, JS, local SVG icons; generic fallback for unmatched icons, original icon fidelity not guaranteed. CSS still has inline styles and controller still uses innerHTML for templates; strict CSP migration and accessibility testing remain.
- Dependency-free static build, Vercel headers, CI and regression tests.

## Evidence and limitations
Node v22.16.0: 10 tests passing, static build passing, npm audit of dependency-free lockfile found 0 vulnerabilities. Chromium navigation blocked by administrator policy; visual and interactive acceptance not completed. Native source examples not compiled. No Vercel resources provisioned. Original docs are historical design intent and may overstate platform readiness; this file and README take precedence. PWA manifest/service worker, full keyboard/focus testing, physical devices, app-store compliance review, native integration and independent Claude/Codex review remain release gates.

## Independent review instructions
Review exact commit, run tests/build, inspect URL/state boundaries, check all template interpolation and CSS variables, replace any remaining unsafe sinks, test real browser interactions, focus/keyboard and reduced motion. Preserve visual identity, refine padding, responsive controls and motion, and verify Android/iOS platform restrictions. Do not merge before successful exact-head CI and native/visual acceptance appropriate to scope.

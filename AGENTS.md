# AGENTS.md — Orbit Engineering & Contribution Guide

## Repository Structure
- `apps/web/index.html` — Self-contained interactive Web / PWA spatial workspace.
- `packages/core/src/windowEngine.js` — Pure functional window geometry, clamping, snapping, and stacking engine.
- `packages/core/src/capabilityEngine.js` — URL sanitizer and cross-platform launch capability resolver.
- `packages/core/src/designTokens.json` — Canonical spacing (4/8/12/16/24px), radii, motion, and color tokens.
- `packages/platform-adapters/` — Platform-specific TypeScript, Kotlin, and Swift adapters.
- `tests/orbit.test.mjs` — Automated Node test suite (`node --test`).
- `docs/` — Architecture, Capability Matrix, Security & Performance Audit, and Limitations.

## Mandatory Guardrails
1. **Never bypass OS sandboxes**: Do not use Android Accessibility Services for window scraping, hidden APIs, or iOS private frameworks.
2. **URL & XSS safety**: All user-entered URLs must pass `sanitizeAndInspectTarget()` before rendering or opening. Never allow `javascript:`, `data:`, or `vbscript:`.
3. **Motion & Accessibility**: Respect `prefers-reduced-motion`, maintain WCAG 2.2 AA contrast, and ensure every gesture has a keyboard/button equivalent.
4. **Verification**: Run `node --test tests/orbit.test.mjs` before committing any core logic changes.

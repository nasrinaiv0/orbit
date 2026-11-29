# Orbit Architecture

## Layered Monorepo Design
1. **Shared Core (`packages/core/`)**: Pure TypeScript/JavaScript state, floating window geometry math (`windowEngine.ts`), capability detection & URL sanitization (`capabilityEngine.ts`), and design tokens (`designTokens.json`). Zero DOM or native dependencies so logic is 100% unit-testable in Node.
2. **Platform Adapters (`packages/platform-adapters/`)**: Thin, store-compliant bridges for Web, Android (Kotlin), and iOS/iPadOS (Swift).
3. **Interactive Spatial Shell (`apps/web/index.html`)**: 60fps pointer-driven floating window manager, 5 dock modes, drag-to-folder library, Universal Search (`Cmd/Ctrl+K`), Workspace Layout persistence, and responsive mobile sheet adaptation (`<= 640px`).

## Motion & Performance Strategy
- Transforms (`scale`, `translate`) and `will-change` keep animations GPU-composited.
- Spring curve `cubic-bezier(0.22, 1, 0.36, 1)` gives crisp spatial deceleration without cartoonish bounce.
- `prefers-reduced-motion: reduce` and the in-app **Reduced Motion** toggle collapse transition durations to `0ms`.

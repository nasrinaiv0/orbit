# Security & Performance Audit

## Security Hardening
- **XSS & Protocol Injection Defense**: `sanitizeAndInspectTarget()` explicitly blocks `javascript:`, `data:`, and `vbscript:` URIs and restricts custom deep links to an explicit allowlist.
- **Iframe Sandboxing**: Embeddable web panels run with `sandbox="allow-scripts allow-same-origin allow-forms allow-popups"` and `referrerpolicy="no-referrer"`.
- **Clickjacking & Framing Transparency**: Known frame-restricted hosts (GitHub, Google, Linear, Figma, Notion, Slack) are detected upfront and presented with a clean launch card instead of a broken grey iframe.
- **Privacy-by-Design**: Zero telemetry, zero credential interception, local-first `localStorage` persistence wrapped in `try/catch` for private browsing/sandboxed environments.

## Performance Characteristics
- **Zero Heavy Runtime Dependencies**: Self-contained web shell with lightweight vector icons and zero bundler bloat.
- **Lifecycle Hygiene**: Closing a floating window tears down active `setInterval` timers (e.g., Focus Timer) immediately to prevent memory leaks.
- **Viewport Clamping**: Window coordinates are recalculated on `resize` so panels never become stranded off-screen.

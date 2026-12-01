# Remaining Limitations & Recommendations

## Platform Limitations (Honest Boundaries)
1. **Third-Party Native Apps Inside Arbitrary Floating Panels**: Neither iOS nor standard Android permits an app to embed arbitrary third-party native app UIs inside its own floating window. Orbit handles this honestly via OS-native multitasking (Android Activity Embedding / freeform intents, iPadOS Stage Manager) and Universal Links.
2. **X-Frame-Options / CSP on Web**: Major SaaS apps (`linear.app`, `figma.com`, `github.com`) forbid iframe embedding via HTTP headers. Orbit detects these hosts and provides a one-click external launch card.
3. **OEM Overlay Restrictions (Android)**: Xiaomi MIUI, Huawei EMUI, and some Samsung power-saving modes can kill background overlay bubbles unless the user grants explicit battery optimization exemption.

## Recommended Next Steps
- **Option A — Ship Web/PWA First**: Deploy `apps/web/` over HTTPS with a `manifest.webmanifest` and service worker. *Pros*: Instant cross-platform reach, zero store review friction. *Cons*: Cannot enumerate installed native mobile apps.
- **Option B — Wrap in Expo + Native Modules**: Connect `packages/core/` with `AndroidOverlayBridge.kt` and `IOSLauncherBridge.swift` in an Expo Dev Client build. *Pros*: True native Android app discovery + optional overlay bubble + iPadOS multi-scene support. *Cons*: Requires Apple Developer & Google Play console review (especially Play's `QUERY_ALL_PACKAGES` declaration if full launcher mode is enabled).

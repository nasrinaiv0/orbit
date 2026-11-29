# Orbit native candidate — implementation and acceptance gates

Baseline PR #1 `4d3fba73c7e015e97f8b14aee30fb4ccfab672dd`. No merge, signed release or publication. Canonical app source is TypeScript; build and automation are Python. Kotlin/Swift are restricted to native bindings. No handwritten .js/.mjs/.cjs/.jsx files. The original controller and legacy tests have documented temporary @ts-nocheck exceptions; core and new bridge use strict types.

## Implemented
- Same compiled workspace packaged for Android and iOS; Python computes SHA-256 for every file and verifies copies. No remote code updates.
- Android Gradle 8.13 / AGP 8.13.2, target API 36, native Activity with WebViewAssetLoader, no broad package visibility or overlay permission. A user-triggered installed-app picker queries launchable activities only and opens selected apps externally. It does NOT persist installed apps in Orbit's web catalog or float other apps.
- iOS UIKit/WKWebView host, bundled resource scheme, app-only navigation, frame-constrained message handler and explicit link launch. iPad target included. Arbitrary native app overlays and app enumeration are unsupported. Native URL policy is intentionally rechecked at the trust boundary; no direct file access or JavaScriptInterface.
- Mobile scrollable toolbar, focus-visible treatment, coarse touch targets, reduced-motion override, cancelled gesture no longer triggers snap, removal of persistent will-change hints.
- CI jobs for TypeScript/Python validation, real desktop/tablet/phone Chromium capture, Android build/lint/emulator and iPhone/iPad XCTest screenshots. All artifacts tied to workflow SHA. Never interpret a queued job or screenshot of static HTML as evidence of acceptance.

## Verified locally before commit
10/10 core tests passed. Strict compilation of shared engines and bridge passed; static build and two identical 12-file native packages passed. Local Chromium navigation failed with ERR_BLOCKED_BY_ADMINISTRATOR; no visual acceptance or local screenshots. Android SDK/Gradle and Xcode unavailable locally. Exact-head CI, native app initialization, screenshot inspection, and physical devices remain required. No paid Vercel sandbox provisioned. Existing reference overlay source under packages/platform-adapters is not packaged or activated.

## Release blockers / independent Claude review
Review exact head without merging: native scheme/module loading and same-origin boundaries, untrusted iframe isolation and URI validation, user-initiated links, local storage failure handling, safe-area/rotation/keyboard, memory/CPU budget, installed app consent and package visibility, Android back and iOS scene lifecycle, icon assets and privacy manifest, package identifiers, signed builds, dependency audit and action pinning, full accessibility, responsive motion/padding. Confirm all native/browser artifacts are genuine and inspect them; add tests for regressions. Strictly type the legacy UI controller incrementally. Do not mark production-ready based on build only. No arbitrary third-party app overlay; Android overlay permissions require separate approved feature/policy review. No App Store/Play publication or production deployment.

Official references: https://developer.android.com/develop/ui/views/layout/webapps/load-local-content ; https://developer.android.com/training/package-visibility/use-cases ; https://developer.android.com/build/releases/agp-8-13-0-release-notes ; https://developer.apple.com/documentation/webkit/wkurlschemehandler ; https://developer.apple.com/design/human-interface-guidelines/web-views . These are design references, not store approval.

## CI environment correction
Run 46323805163: validation passed; Playwright 1.57.0 could not install on Ubuntu 26.04; Android SDK manager was not on PATH. Pin Linux jobs to Ubuntu 24.04, explicitly initialize Android SDK tooling, check out the PR head directly and name artifacts by that SHA. No test or acceptance gate was removed. Fresh run required.

# Platform Capability Matrix

| Capability | Web / PWA | Android (API 29+) | iPadOS (16+) | iOS (16+) |
| :--- | :--- | :--- | :--- | :--- |
| **In-App Floating Windows** | Full (draggable, resizable, magnetic snap) | Full in-app + optional `SYSTEM_ALERT_WINDOW` launcher bubble | Full in-app + Stage Manager multi-scene | Adaptive sheets & full-screen panels |
| **Third-Party Native App Discovery** | Not applicable | Permitted via `PackageManager` + `<queries>` | Not permitted by OS sandbox | Not permitted by OS sandbox |
| **Third-Party Native App Floating** | Not applicable | System freeform / split-screen intent only | System Stage Manager / Slide Over only | Not permitted (opens via Universal Link) |
| **Web Apps & PWAs in Panels** | Sandboxed `<iframe>` + CSP/X-Frame fallback | Custom Tabs / WebView / In-app panel | WKWebView in-app floating panel | WKWebView adaptive sheet |
| **Keyboard Shortcuts & Pointer** | Full (`Cmd/Ctrl+K`, `Alt+Arrows`, drag) | Full with external keyboard/mouse | Full (`UIKeyCommand` + trackpad) | External keyboard supported |
| **Store / Policy Compliance** | WCAG 2.2 AA, CSP safe | Google Play compliant (no Accessibility abuse) | App Store Review Guidelines compliant | App Store Review Guidelines compliant |

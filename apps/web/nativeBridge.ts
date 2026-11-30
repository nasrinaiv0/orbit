import { sanitizeAndInspectTarget } from '../../packages/core/src/capabilityEngine.js';

type NativeMessage = { action: 'open'; url: string } | { action: 'pickInstalledApps' };
type Bridge = { postMessage(message: string): void };
type NativeWindow = Window & { OrbitNative?: Bridge; webkit?: { messageHandlers?: { orbitNative?: Bridge } } };

export function installNativeBridge(): void {
  const host = window as NativeWindow;
  const android = location.origin === 'https://appassets.androidplatform.net' && host.OrbitNative;
  const ios = location.protocol === 'orbit-local:' && location.hostname === 'localhost' && host.webkit?.messageHandlers?.orbitNative;
  const bridge = android || ios;
  if (!bridge || window.top !== window) return;
  const send = (message: NativeMessage) => bridge.postMessage(JSON.stringify(message));
  for (const id of ['nativeAppsBtn', 'nativeQuickAppsBtn', 'nativeSideAppsBtn']) {
    const picker = document.getElementById(id);
    if (!picker) continue;
    picker.hidden = false;
    const baseLabel = android ? 'Installed apps' : 'App links';
    const label = id === 'nativeQuickAppsBtn' ? baseLabel : id === 'nativeSideAppsBtn' ? `${baseLabel} (side menu)` : `${baseLabel} (setup)`;
    picker.setAttribute('aria-label', label);
    picker.setAttribute('title', label);
    if (id !== 'nativeQuickAppsBtn') picker.textContent = baseLabel;
    picker.addEventListener('click', event => { if (event.isTrusted) send({action:'pickInstalledApps'}); });
  }
  document.addEventListener('click', event => {
    if (!event.isTrusted || event.defaultPrevented || !(event.target instanceof Element)) return;
    const anchor = event.target.closest<HTMLAnchorElement>('a[target="_blank"]');
    if (!anchor || !anchor.getAttribute('href') || anchor.getAttribute('href') === '#') return;
    const decision = sanitizeAndInspectTarget(anchor.href, 'deeplink');
    event.preventDefault();
    if (decision.valid && decision.url) send({ action:'open', url:decision.url });
  });
}

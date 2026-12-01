export interface LaunchResult {
  launched: boolean;
  strategy: 'native-panel' | 'sandboxed-iframe' | 'external-tab';
  reason?: string;
}

export class WebLauncherAdapter {
  launchExternal(url: string): LaunchResult {
    const win = window.open(url, '_blank', 'noopener,noreferrer');
    return {
      launched: Boolean(win),
      strategy: 'external-tab',
      reason: win ? undefined : 'Popup blocked by browser; user click required.'
    };
  }

  supportsPWAInstall(): boolean {
    return 'serviceWorker' in navigator;
  }
}

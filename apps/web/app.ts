// Typed DOM controller. Static markup references are checked before use.
import {sanitizeAndInspectTarget} from '../../packages/core/src/capabilityEngine.js';
import {getSafeBounds as safeBounds,clampWindowRect as clampRect,computeAutoTileRects,type Rect} from '../../packages/core/src/windowEngine.js';
import {restoreState, choices, type CatalogApp, type OrbitState, type OrbitSettings} from '../../packages/core/src/stateEngine.js';
import {calculate} from '../../packages/core/src/calculator.js';
import {createFrameCoalescer} from '../../packages/core/src/frameCoalescer.js';
import {renderIcons} from './icons.js';
import {installNativeBridge} from './nativeBridge.js';
installNativeBridge();
(function () {
      'use strict';
      function requiredId<T extends HTMLElement>(id: string, ctor: {new(): T}): T {
        const el = document.getElementById(id);
        if (!(el instanceof ctor)) throw new Error(`Missing or invalid Orbit element: ${id}`);
        return el;
      }
      function requiredQuery<T extends Element>(root: ParentNode, selector: string, ctor: {new(): T}): T {
        const el = root.querySelector(selector);
        if (!(el instanceof ctor)) throw new Error(`Missing or invalid Orbit selector: ${selector}`);
        return el;
      }
      const displayScheduler = {request: (callback: () => void) => requestAnimationFrame(callback), cancel: (id: number) => cancelAnimationFrame(id)};
      function settingKey(value: string|null): value is keyof OrbitSettings { return value !== null && Object.hasOwn(choices,value); }


      /* =========================================================
         1. SECURITY & CAPABILITY DETECTION ENGINE
         ========================================================= */
      /* =========================================================
         2. DEFAULT CATALOG, WORKSPACES & PERSISTENT STATE
         ========================================================= */
      const STORAGE_KEY = 'orbit_launcher_v1';

      const DEFAULT_APPS: CatalogApp[] = [
        {
          id: 'app-browser',
          name: 'Browser',
          type: 'builtin',
          builtin: 'browser',
          icon: 'globe',
          color: '#0284c7',
          pinned: true,
          favorite: true,
          defaultSize: { w: 540, h: 460 }
        },
        {
          id: 'app-notes',
          name: 'Notes',
          type: 'builtin',
          builtin: 'notes',
          icon: 'file-text',
          color: '#2563eb',
          pinned: true,
          favorite: true,
          defaultSize: { w: 460, h: 420 }
        },
        {
          id: 'app-tasks',
          name: 'Tasks',
          type: 'builtin',
          builtin: 'tasks',
          icon: 'check-square',
          color: '#0f766e',
          pinned: true,
          favorite: true,
          defaultSize: { w: 380, h: 430 }
        },
        {
          id: 'app-timer',
          name: 'Focus',
          type: 'builtin',
          builtin: 'timer',
          icon: 'timer',
          color: '#7c3aed',
          pinned: true,
          favorite: true,
          defaultSize: { w: 340, h: 360 }
        },
        {
          id: 'app-calc',
          name: 'Calculator',
          type: 'builtin',
          builtin: 'calculator',
          icon: 'calculator',
          color: '#334155',
          pinned: true,
          favorite: false,
          defaultSize: { w: 310, h: 420 }
        },
        {
          id: 'app-wiki',
          name: 'Wikipedia',
          type: 'web',
          url: 'https://en.m.wikipedia.org/wiki/Spatial_computing',
          icon: 'book-open',
          color: '#475569',
          pinned: true,
          favorite: true,
          defaultSize: { w: 540, h: 500 }
        },
        {
          id: 'app-inspector',
          name: 'Capabilities',
          type: 'builtin',
          builtin: 'inspector',
          icon: 'shield-check',
          color: '#059669',
          pinned: true,
          favorite: false,
          defaultSize: { w: 580, h: 470 }
        },
        {
          id: 'app-linear',
          name: 'Linear',
          type: 'deeplink',
          url: 'https://linear.app',
          icon: 'layers',
          color: '#4f46e5',
          pinned: false,
          favorite: true,
          defaultSize: { w: 420, h: 330 }
        },
        {
          id: 'app-figma',
          name: 'Figma',
          type: 'deeplink',
          url: 'https://figma.com',
          icon: 'figma',
          color: '#e11d48',
          pinned: false,
          favorite: false,
          defaultSize: { w: 420, h: 330 }
        },
        {
          id: 'app-gmail',
          name: 'Gmail',
          type: 'deeplink',
          url: 'https://mail.google.com',
          icon: 'mail',
          color: '#dc2626',
          pinned: false,
          favorite: true,
          defaultSize: { w: 460, h: 360 }
        },
        {
          id: 'app-calendar',
          name: 'Google Calendar',
          type: 'deeplink',
          url: 'https://calendar.google.com',
          icon: 'calendar',
          color: '#2563eb',
          pinned: false,
          favorite: true,
          defaultSize: { w: 460, h: 360 }
        },
        {
          id: 'app-youtube',
          name: 'YouTube',
          type: 'deeplink',
          url: 'https://www.youtube.com',
          icon: 'play',
          color: '#ef4444',
          pinned: false,
          favorite: false,
          defaultSize: { w: 500, h: 380 }
        },
        {
          id: 'app-spotify',
          name: 'Spotify',
          type: 'deeplink',
          url: 'https://open.spotify.com',
          icon: 'music',
          color: '#16a34a',
          pinned: false,
          favorite: true,
          defaultSize: { w: 440, h: 350 }
        },
        {
          id: 'app-whatsapp',
          name: 'WhatsApp',
          type: 'deeplink',
          url: 'https://web.whatsapp.com',
          icon: 'message-circle',
          color: '#15803d',
          pinned: false,
          favorite: true,
          defaultSize: { w: 440, h: 350 }
        },
        {
          id: 'app-notion',
          name: 'Notion',
          type: 'deeplink',
          url: 'https://www.notion.so',
          icon: 'notebook-pen',
          color: '#18181b',
          pinned: false,
          favorite: false,
          defaultSize: { w: 460, h: 360 }
        },
        {
          id: 'app-github',
          name: 'GitHub',
          type: 'deeplink',
          url: 'https://github.com',
          icon: 'github',
          color: '#334155',
          pinned: false,
          favorite: false,
          defaultSize: { w: 460, h: 360 }
        },
        {
          id: 'app-maps',
          name: 'Google Maps',
          type: 'deeplink',
          url: 'https://maps.google.com',
          icon: 'map-pin',
          color: '#0284c7',
          pinned: false,
          favorite: false,
          defaultSize: { w: 460, h: 360 }
        }
      ];

      const DEFAULT_STATE: OrbitState = {
        apps: DEFAULT_APPS,
        folders: [
          { id: 'folder-design', name: 'Workspace Tools', appIds: ['app-linear', 'app-figma'] }
        ],
        recentIds: ['app-notes', 'app-tasks', 'app-inspector'],
        activeWorkspaceId: 'ws-focus',
        workspaces: [
          {
            id: 'ws-focus',
            name: 'Focus',
            layout: [
              { appId: 'app-notes', x: 56, y: 78, w: 540, h: 450 },
              { appId: 'app-calc', x: 612, y: 78, w: 310, h: 450 }
            ]
          },
          {
            id: 'ws-research',
            name: 'Research',
            layout: [
              { appId: 'app-wiki', x: 64, y: 80, w: 520, h: 470 },
              { appId: 'app-notes', x: 604, y: 80, w: 400, h: 470 }
            ]
          },
          {
            id: 'ws-system',
            name: 'System',
            layout: [
              { appId: 'app-inspector', x: 90, y: 82, w: 580, h: 460 },
              { appId: 'app-timer', x: 690, y: 82, w: 320, h: 360 }
            ]
          }
        ],
        settings: {
          dockPosition: 'bottom',
          theme: 'dark',
          accent: 'cobalt',
          wallpaper: 'obsidian',
          surface: 'matte',
          dockSize: 'standard',
          motion: 'balanced',
          openBehavior: 'cascade'
        },
        permissions: {
          overlayOverride: true,
          appAccessGranted: true,
          setupSeen: false
        },
        appData: {
          notes: 'Orbit Workspace\n\n• Drag any window header to reposition.\n• Drag to the left, right, or top screen edge for magnetic snapping.\n• Double-click a window header to maximize.\n• Press ⌘K (or Ctrl+K) for Universal Search.\n• Open Personalize (top right) to switch between Bottom Dock, Sidebars, Floating Bubble, or Edge Panel.',
          tasks: [
            { id: 't1', text: 'Try magnetic left/right edge snapping', done: false },
            { id: 't2', text: 'Switch launcher to Floating Bubble or Left Sidebar', done: false },
            { id: 't3', text: 'Drag two apps together in Library to make a folder', done: false },
            { id: 't4', text: 'Inspect cross-platform capability matrix', done: true }
          ]
        }
      };

      function loadState() {
        try { return restoreState(localStorage.getItem(STORAGE_KEY), DEFAULT_STATE); }
        catch { return structuredClone(DEFAULT_STATE); }
      }

      function saveState() {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify({
            apps: state.apps,
            folders: state.folders,
            recentIds: state.recentIds,
            activeWorkspaceId: state.activeWorkspaceId,
            workspaces: state.workspaces,
            settings: state.settings,
            permissions: state.permissions,
            appData: state.appData
          }));
        } catch (e) {
          // Storage disabled in restricted sandbox — continue cleanly in-memory
        }
      }

      let state = loadState();
      interface RuntimeWindow extends Rect { id:string; appId:string; prevRect:Rect|null; z:number; minimized:boolean; maximized:boolean; fullscreen:boolean }
      interface SplitSession { mode: 'vertical'|'horizontal'; winIds: [string,string]; ratio:number }
      let windows: RuntimeWindow[] = []; // Runtime window instances
      let zCounter = 120;
      let focusedWindowId: string|null = null;
      let libFilter = 'all';
      let activeFolderId: string|null = null;
      let editingAppId: string|null = null;
      let timerIntervals: Record<string,number> = {};
      let resetConfirmPending = false;

      /* =========================================================
         3. DOM REFERENCES & UTILITIES
         ========================================================= */
      const stage = requiredId('stage', HTMLElement);
      const snapPreview = requiredId('snapPreview', HTMLElement);
      const emptyHint = requiredId('emptyHint', HTMLElement);
      const dockShell = requiredId('dockShell', HTMLElement);
      const dockBar = requiredId('dockBar', HTMLElement);
      const workspaceTabs = requiredId('workspaceTabs', HTMLElement);
      const activeWinCount = requiredId('activeWinCount', HTMLElement);
      const toastStack = requiredId('toastStack', HTMLElement);
      const contextMenu = requiredId('contextMenu', HTMLElement);

      function showToast(msg: string) {
        const el = document.createElement('div');
        el.className = 'toast';
        el.textContent = msg;
        toastStack.appendChild(el);
        setTimeout(() => {
          el.style.opacity = '0';
          el.style.transform = 'translateY(-6px)';
          el.style.transition = 'opacity 180ms ease, transform 180ms ease';
          setTimeout(() => el.remove(), 200);
        }, 2300);
      }

      function refreshIcons() {
        renderIcons(document);
      }

      function getSafeBounds() { return safeBounds({width:window.innerWidth,height:window.innerHeight},state.settings.dockPosition); }
      function clampWindowRect(rect: Rect) { return clampRect(rect,getSafeBounds(),240,180); }

      /* =========================================================
         4. APPLY THEME & PERSONALIZATION SETTINGS
         ========================================================= */
      function resolveTheme(pref: string) {
        if (pref === 'system') {
          return window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
        }
        return pref;
      }

      function applySettings() {
        const s = state.settings;
        document.documentElement.setAttribute('data-theme', resolveTheme(s.theme));
        document.documentElement.setAttribute('data-accent', s.accent);
        document.documentElement.setAttribute('data-surface', s.surface);
        document.documentElement.setAttribute('data-motion', s.motion);
        requiredId('workspaceBg', HTMLElement).setAttribute('data-wallpaper', s.wallpaper);

        dockShell.setAttribute('data-position', s.dockPosition);
        if (s.dockPosition !== 'bubble' && s.dockPosition !== 'edge') {
          dockShell.classList.remove('expanded');
        }

        const sizeMap: Record<string,string[]> = { compact: ['38px', '44px', '12px'], standard: ['44px', '52px', '16px'], large: ['52px', '60px', '20px'] };
        const [dockPx, gridPx, gapPx] = sizeMap[s.dockSize] || sizeMap.standard;
        document.documentElement.style.setProperty('--dock-icon-size', dockPx);
        document.documentElement.style.setProperty('--grid-icon-size', gridPx);
        document.documentElement.style.setProperty('--grid-gap', gapPx);

        // Sync active buttons in settings drawer
        document.querySelectorAll<HTMLElement>('[data-setting]').forEach(group => {
          const key = group.getAttribute('data-setting');
          group.querySelectorAll<HTMLElement>('[data-val]').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-val') === (settingKey(key) ? s[key] : undefined));
          });
        });

        saveState();
      }

      /* =========================================================
         5. FLOATING WINDOW ENGINE
         ========================================================= */
      function computeInitialRect(app: CatalogApp, explicitRect?: Rect) {
        const b = getSafeBounds();
        if (explicitRect) return clampWindowRect(explicitRect);

        const defW = (app.defaultSize && app.defaultSize.w) || 460;
        const defH = (app.defaultSize && app.defaultSize.h) || 420;
        const mode = state.settings.openBehavior;

        if (mode === 'split') {
          const halfW = Math.floor((b.width - 12) / 2);
          const slot = windows.filter(w => !w.minimized).length % 2;
          return clampWindowRect({
            x: slot === 0 ? b.left : b.left + halfW + 12,
            y: b.top,
            w: halfW,
            h: b.height
          });
        }

        if (mode === 'center') {
          return clampWindowRect({
            x: b.left + (b.width - defW) / 2,
            y: b.top + (b.height - defH) / 2,
            w: defW,
            h: defH
          });
        }

        // Default: intelligent cascade
        const offset = (windows.length % 6) * 28;
        return clampWindowRect({
          x: b.left + 28 + offset,
          y: b.top + 18 + offset,
          w: defW,
          h: defH
        });
      }

      function openApp(appId: string|null, explicitRect?: Rect) {
        const app = state.apps.find(a => a.id === appId);
        if (!app) return;

        // Track recent
        state.recentIds = [app.id, ...state.recentIds.filter(id => id !== appId)].slice(0, 12);
        saveState();

        // If already open, focus or unminimize it
        const existing = windows.find(w => w.appId === appId);
        if (existing) {
          existing.minimized = false;
          focusWindow(existing.id);
          syncWindowDOM(existing);
          renderDock();
          return;
        }

        const rect = computeInitialRect(app, explicitRect);
        const win: RuntimeWindow = {
          id: 'win-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
          appId: app.id,
          x: rect.x,
          y: rect.y,
          w: rect.w,
          h: rect.h,
          prevRect: null,
          z: ++zCounter,
          minimized: false,
          maximized: false,
          fullscreen: false
        };
        windows.push(win);
        createWindowDOM(win, app);
        focusWindow(win.id);
        updateStageMeta();
      }

      function focusWindow(winId: string|null) {
        const win = windows.find(w => w.id === winId);
        if (!win) return;
        win.z = ++zCounter;
        focusedWindowId = win.id;
        windows.forEach(w => {
          const el = document.getElementById(w.id);
          if (!el) return;
          el.style.zIndex = String(w.z);
          el.classList.toggle('focused', w.id === focusedWindowId);
        });
        renderDock();
      }

      function closeWindow(winId: string|null) {
        if (winId === null) return;
        const idx = windows.findIndex(w => w.id === winId);
        if (idx === -1) return;
        if (timerIntervals[winId]) {
          clearInterval(timerIntervals[winId]);
          delete timerIntervals[winId];
        }
        const el = document.getElementById(winId);
        if (el) {
          el.style.opacity = '0';
          el.style.transform = 'scale(0.92) translateY(8px)';
          setTimeout(() => el.remove(), 160);
        }
        windows.splice(idx, 1);
        if (activeSplitSession && activeSplitSession.winIds.includes(winId)) clearSplitSession();
        if (focusedWindowId === winId) {
          const top = [...windows].filter(w => !w.minimized).sort((a, b) => b.z - a.z)[0];
          focusedWindowId = top ? top.id : null;
          if (focusedWindowId) focusWindow(focusedWindowId);
        }
        updateStageMeta();
      }

      function minimizeWindow(winId: string|null) {
        if (winId === null) return;
        const win = windows.find(w => w.id === winId);
        if (!win) return;
        const app = state.apps.find(a => a.id === win.appId);
        win.minimized = true;
        win.fullscreen = false;
        if (activeSplitSession && activeSplitSession.winIds.includes(winId)) clearSplitSession();
        syncWindowDOM(win);
        if (focusedWindowId === winId) {
          const top = [...windows].filter(w => !w.minimized).sort((a, b) => b.z - a.z)[0];
          focusedWindowId = top ? top.id : null;
          if (focusedWindowId) focusWindow(focusedWindowId);
        }
        updateStageMeta();
        if (app) showToast(`Minimized ${app.name} to dock`);
      }

      function toggleMaximize(winId: string|null) {
        if (winId === null) return;
        const win = windows.find(w => w.id === winId);
        if (!win) return;
        const b = getSafeBounds();
        if (win.fullscreen || win.maximized) {
          const r = win.prevRect || { x: b.left + 40, y: b.top + 20, w: 460, h: 420 };
          win.x = r.x; win.y = r.y; win.w = r.w; win.h = r.h;
          win.maximized = false;
          win.fullscreen = false;
        } else {
          win.prevRect = { x: win.x, y: win.y, w: win.w, h: win.h };
          win.x = 0; win.y = 0; win.w = window.innerWidth; win.h = window.innerHeight;
          win.maximized = true;
          win.fullscreen = true;
          if (activeSplitSession && activeSplitSession.winIds.includes(winId)) clearSplitSession();
        }
        animateWindowRect(win);
        const el = document.getElementById(win.id);
        if (el) {
          const maxBtn = el.querySelector<HTMLButtonElement>('[data-action="maximize"]');
          if (maxBtn) {
            maxBtn.innerHTML = `<i data-lucide="${win.fullscreen ? 'minimize-2' : 'maximize-2'}" style="width:13px;height:13px;"></i>`;
            maxBtn.title = win.fullscreen ? 'Exit Full Screen' : 'Full Screen';
            refreshIcons();
          }
        }
        focusWindow(winId);
      }

      function snapWindow(winId: string|null, zone: string) {
        const win = windows.find(w => w.id === winId);
        if (!win) return;
        const b = getSafeBounds();
        if (!win.maximized && !win.prevRect) {
          win.prevRect = { x: win.x, y: win.y, w: win.w, h: win.h };
        }
        const halfW = Math.floor((b.width - 12) / 2);
        if (zone === 'left') {
          win.x = b.left; win.y = b.top; win.w = halfW; win.h = b.height;
          win.maximized = false;
        } else if (zone === 'right') {
          win.x = b.left + halfW + 12; win.y = b.top; win.w = halfW; win.h = b.height;
          win.maximized = false;
        } else if (zone === 'top-half') {
          const halfH = Math.floor((b.height - 14) / 2);
          win.x = b.left; win.y = b.top; win.w = b.width; win.h = halfH;
          win.maximized = false;
        } else if (zone === 'bottom-half') {
          const halfH = Math.floor((b.height - 14) / 2);
          win.x = b.left; win.y = b.top + halfH + 14; win.w = b.width; win.h = halfH;
          win.maximized = false;
        } else if (zone === 'top') {
          win.x = b.left; win.y = b.top; win.w = b.width; win.h = b.height;
          win.maximized = true;
        }
        animateWindowRect(win);
        focusWindow(winId);
      }

      function animateWindowRect(win: RuntimeWindow) {
        const el = document.getElementById(win.id);
        if (!el) return;
        el.classList.add('snapping');
        syncWindowDOM(win);
        setTimeout(() => el.classList.remove('snapping'), 280);
      }

      function syncWindowDOM(win: RuntimeWindow) {
        const el = document.getElementById(win.id);
        if (!el) return;
        el.style.left = win.x + 'px';
        el.style.top = win.y + 'px';
        el.style.width = win.w + 'px';
        el.style.height = win.h + 'px';
        el.style.zIndex = String(win.z);
        el.classList.toggle('minimized', !!win.minimized);
        el.classList.toggle('fullscreen', !!win.fullscreen);
        el.classList.toggle('focused', win.id === focusedWindowId);
      }

      function updateStageMeta() {
        const visibleCount = windows.filter(w => !w.minimized).length;
        activeWinCount.textContent = String(windows.length);
        emptyHint.classList.toggle('hidden', visibleCount > 0);
        renderDock();
      }

      /* =========================================================
         6. WINDOW DOM BUILDER + DRAG / RESIZE / SNAP PHYSICS
         ========================================================= */
      function createWindowDOM(win: RuntimeWindow, app: CatalogApp) {
        const el = document.createElement('section');
        el.id = win.id;
        el.className = 'floating-window';
        el.setAttribute('role', 'region');
        el.setAttribute('aria-label', app.name + ' window');

        const cap = app.type === 'builtin'
          ? { badge: 'Native Panel', mode: 'native-panel' }
          : sanitizeAndInspectTarget(app.url, app.type);

        el.innerHTML = `
          <div class="win-header" data-drag-handle="true">
            <div class="win-title-group">
              <span class="win-app-icon" style="background:${app.color};">
                <i data-lucide="${app.icon || 'app-window'}" style="width:13px;height:13px;"></i>
              </span>
              <span class="win-title">${escapeHtml(app.name)}</span>
              <span class="win-badge">${escapeHtml(cap.badge || 'Panel')}</span>
            </div>
            <div class="win-controls">
              <button class="win-ctrl-btn" data-action="flip-orientation" title="Switch Portrait ↔ Landscape (Alt+R)" aria-label="Switch Portrait and Landscape">
                <i data-lucide="rotate-cw" style="width:13.5px;height:13.5px;"></i>
              </button>
              <button class="win-ctrl-btn" data-action="ratio" title="Adjust Screen Ratio (9:16, 4:3, 1:1, 16:9)" aria-label="Adjust Screen Ratio">
                <i data-lucide="scaling" style="width:13.5px;height:13.5px;"></i>
              </button>
              <button class="win-ctrl-btn" data-action="snap-left" title="Snap Left (Alt+←)" aria-label="Snap Left">
                <i data-lucide="panel-left" style="width:14px;height:14px;"></i>
              </button>
              <button class="win-ctrl-btn" data-action="snap-right" title="Snap Right (Alt+→)" aria-label="Snap Right">
                <i data-lucide="panel-right" style="width:14px;height:14px;"></i>
              </button>
              <button class="win-ctrl-btn" data-action="minimize" title="Minimize to Dock" aria-label="Minimize">
                <i data-lucide="minus" style="width:14px;height:14px;"></i>
              </button>
              <button class="win-ctrl-btn" data-action="maximize" title="Maximize / Restore" aria-label="Maximize">
                <i data-lucide="maximize-2" style="width:13px;height:13px;"></i>
              </button>
              <button class="win-ctrl-btn close" data-action="close" title="Close" aria-label="Close">
                <i data-lucide="x" style="width:14px;height:14px;"></i>
              </button>
            </div>
          </div>
          <div class="win-body"></div>
          <div class="resize-handle resize-n"  data-dir="n"></div>
          <div class="resize-handle resize-s"  data-dir="s"></div>
          <div class="resize-handle resize-e"  data-dir="e"></div>
          <div class="resize-handle resize-w"  data-dir="w"></div>
          <div class="resize-handle resize-se" data-dir="se"></div>
          <div class="resize-handle resize-sw" data-dir="sw"></div>
          <div class="resize-handle resize-ne" data-dir="ne"></div>
          <div class="resize-handle resize-nw" data-dir="nw"></div>
        `;

        el.addEventListener('pointerdown', () => focusWindow(win.id));

        // Window header buttons
        el.querySelectorAll<HTMLElement>('.win-ctrl-btn').forEach(btn => {
          btn.addEventListener('pointerdown', e => e.stopPropagation());
          btn.addEventListener('click', e => {
            e.stopPropagation();
            const act = btn.getAttribute('data-action');
            if (act === 'close') closeWindow(win.id);
            else if (act === 'minimize') minimizeWindow(win.id);
            else if (act === 'maximize') toggleMaximize(win.id);
            else if (act === 'snap-left') snapWindow(win.id, 'left');
            else if (act === 'snap-right') snapWindow(win.id, 'right');
            else if (act === 'ratio') openRatioMenu(btn, win.id);
            else if (act === 'flip-orientation') toggleWindowOrientation(win.id);
          });
        });

        // Header drag + double-click maximize + magnetic edge snapping
        const header = requiredQuery(el, '.win-header', HTMLElement);
        header.addEventListener('dblclick', e => {
          if ((e.target instanceof Element ? e.target : null)?.closest('.win-controls')) return;
          toggleMaximize(win.id);
        });

        header.addEventListener('pointerdown', e => {
          if (!e.isPrimary || e.button !== 0) return;
          if ((e.target instanceof Element ? e.target : null)?.closest('.win-controls')) return;
          e.preventDefault();
          focusWindow(win.id);

          const startX = e.clientX;
          const startY = e.clientY;
          const origX = win.x;
          const origY = win.y;
          const original = {x:win.x,y:win.y,w:win.w,h:win.h,maximized:win.maximized,fullscreen:win.fullscreen};
          const wasCustom = el.classList.contains('custom-sized');
          let activeSnapZone: string|null = null;
          const guideV = requiredId('alignGuideV', HTMLElement);
          const guideH = requiredId('alignGuideH', HTMLElement);

          el.classList.add('dragging', 'custom-sized');
          header.setPointerCapture(e.pointerId);

          function applyMove(ev: PointerEvent) {
            const dx = ev.clientX - startX;
            const dy = ev.clientY - startY;
            if ((win.maximized || win.fullscreen) && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
              win.maximized = false;
              win.fullscreen = false;
              if (win.prevRect) {
                win.w = win.prevRect.w;
                win.h = win.prevRect.h;
              }
            }
            const b = getSafeBounds();
            let nextX = origX + dx;
            let nextY = origY + dy;

            // Smart Magnetic Alignment (All 4 Screen Sides + Center + Other Floating Windows)
            const snapTol = 10;
            const gap = 10;
            let guideX = null;
            let guideY = null;

            const xTargets = [
              { val: b.left, guide: b.left },
              { val: b.right - win.w, guide: b.right },
              { val: b.left + (b.width - win.w) / 2, guide: b.left + b.width / 2 }
            ];
            const yTargets = [
              { val: b.top, guide: b.top },
              { val: b.bottom - win.h, guide: b.bottom },
              { val: b.top + (b.height - win.h) / 2, guide: b.top + b.height / 2 }
            ];

            windows.forEach(other => {
              if (other.id === win.id || other.minimized) return;
              xTargets.push(
                { val: other.x, guide: other.x },
                { val: other.x + other.w - win.w, guide: other.x + other.w },
                { val: other.x + other.w + gap, guide: other.x + other.w + gap / 2 },
                { val: other.x - win.w - gap, guide: other.x - gap / 2 }
              );
              yTargets.push(
                { val: other.y, guide: other.y },
                { val: other.y + other.h - win.h, guide: other.y + other.h },
                { val: other.y + other.h + gap, guide: other.y + other.h + gap / 2 },
                { val: other.y - win.h - gap, guide: other.y - gap / 2 }
              );
            });

            for (const t of xTargets) {
              if (Math.abs(nextX - t.val) <= snapTol) {
                nextX = t.val;
                guideX = t.guide;
                break;
              }
            }
            for (const t of yTargets) {
              if (Math.abs(nextY - t.val) <= snapTol) {
                nextY = t.val;
                guideY = t.guide;
                break;
              }
            }

            if (guideV) {
              if (guideX !== null) { guideV.style.left = Math.round(guideX) + 'px'; guideV.classList.add('visible'); }
              else guideV.classList.remove('visible');
            }
            if (guideH) {
              if (guideY !== null) { guideH.style.top = Math.round(guideY) + 'px'; guideH.classList.add('visible'); }
              else guideH.classList.remove('visible');
            }

            const clamped = clampWindowRect({ x: nextX, y: nextY, w: win.w, h: win.h });
            win.x = clamped.x;
            win.y = clamped.y;
            syncWindowDOM(win);

            // Magnetic 4-side edge snap detection (Left, Right, Top, Bottom)
            const edgeThr = 20;
            if (ev.clientX <= edgeThr) {
              activeSnapZone = 'left';
              showSnapPreview(b.left, b.top, Math.floor((b.width - 10) / 2), b.height);
            } else if (ev.clientX >= window.innerWidth - edgeThr) {
              activeSnapZone = 'right';
              const hw = Math.floor((b.width - 10) / 2);
              showSnapPreview(b.left + hw + 10, b.top, hw, b.height);
            } else if (ev.clientY <= 56) {
              activeSnapZone = 'top-half';
              showSnapPreview(b.left, b.top, b.width, Math.floor((b.height - 10) / 2));
            } else if (ev.clientY >= window.innerHeight - edgeThr) {
              activeSnapZone = 'bottom-half';
              const hh = Math.floor((b.height - 10) / 2);
              showSnapPreview(b.left, b.top + hh + 10, b.width, hh);
            } else {
              activeSnapZone = null;
              hideSnapPreview();
            }
          }

          const frameQueue = createFrameCoalescer(applyMove, displayScheduler);
          function onMove(event: PointerEvent) { if (event.pointerId === e.pointerId) frameQueue.push(event); }
          function onUp(event: PointerEvent) {
            if (event.pointerId !== e.pointerId) return;
            if (event.type === 'pointerup') frameQueue.flush();
            else { frameQueue.discard(); Object.assign(win, original); el.classList.toggle('custom-sized', wasCustom); syncWindowDOM(win); }
            el.classList.remove('dragging');
            if (guideV) guideV.classList.remove('visible');
            if (guideH) guideH.classList.remove('visible');
            header.removeEventListener('pointermove', onMove);
            header.removeEventListener('pointerup', onUp);
            header.removeEventListener('pointercancel', onUp);
            header.removeEventListener('lostpointercapture', onUp);
            hideSnapPreview();
            if (activeSnapZone && event?.type === 'pointerup') {
              snapWindow(win.id, activeSnapZone);
            }
          }

          header.addEventListener('pointermove', onMove);
          header.addEventListener('pointerup', onUp);
          header.addEventListener('pointercancel', onUp);
          header.addEventListener('lostpointercapture', onUp);
        });

        // 8-direction resize handles
        el.querySelectorAll<HTMLElement>('.resize-handle').forEach(handle => {
          handle.addEventListener('pointerdown', e => {
            if (!e.isPrimary || e.button !== 0) return;
            if (window.innerWidth <= 640 && handle.getAttribute('data-dir') !== 'se') return;
            e.preventDefault();
            e.stopPropagation();
            focusWindow(win.id);

            const dir = handle.getAttribute('data-dir') || '';
            if (!dir) return;
            const startX = e.clientX;
            const startY = e.clientY;
            const startRect = { x: win.x, y: win.y, w: win.w, h: win.h };
            const original = {...startRect,maximized:win.maximized,fullscreen:win.fullscreen};
            const wasCustom = el.classList.contains('custom-sized');
            const b = getSafeBounds();
            el.classList.add('resizing');
            handle.setPointerCapture(e.pointerId);

            function applyMove(ev: PointerEvent) {
              const dx = ev.clientX - startX;
              const dy = ev.clientY - startY;
              let nx = startRect.x, ny = startRect.y, nw = startRect.w, nh = startRect.h;

              if (dir.includes('e')) nw = Math.max(280, Math.min(startRect.w + dx, b.right - startRect.x));
              if (dir.includes('s')) nh = Math.max(220, Math.min(startRect.h + dy, b.bottom - startRect.y));
              if (dir.includes('w')) {
                const maxShift = startRect.w - 280;
                const shift = Math.max(b.left - startRect.x, Math.min(dx, maxShift));
                nx = startRect.x + shift;
                nw = startRect.w - shift;
              }
              if (dir.includes('n')) {
                const maxShift = startRect.h - 220;
                const shift = Math.max(b.top - startRect.y, Math.min(dy, maxShift));
                ny = startRect.y + shift;
                nh = startRect.h - shift;
              }
              win.x = Math.round(nx); win.y = Math.round(ny);
              win.w = Math.round(nw); win.h = Math.round(nh);
              win.maximized = false;
              win.fullscreen = false;
              el.classList.add('custom-sized');
              syncWindowDOM(win);
            }

            const frameQueue = createFrameCoalescer(applyMove, displayScheduler);
            function onMove(event: PointerEvent) { if (event.pointerId === e.pointerId) frameQueue.push(event); }
            function onUp(event: PointerEvent) {
              if (event.pointerId !== e.pointerId) return;
              if (event.type === 'pointerup') frameQueue.flush();
              else { frameQueue.discard(); Object.assign(win, original); el.classList.toggle('custom-sized', wasCustom); syncWindowDOM(win); }
              el.classList.remove('resizing');
              handle.removeEventListener('pointermove', onMove);
              handle.removeEventListener('pointerup', onUp);
              handle.removeEventListener('pointercancel', onUp);
              handle.removeEventListener('lostpointercapture', onUp);
            }

            handle.addEventListener('pointermove', onMove);
            handle.addEventListener('pointerup', onUp);
            handle.addEventListener('pointercancel', onUp);
            handle.addEventListener('lostpointercapture', onUp);
          });
        });

        // Populate interactive app content
        const body = requiredQuery(el, '.win-body', HTMLElement);
        mountAppContent(body, app, win);

        stage.appendChild(el);
        syncWindowDOM(win);
        refreshIcons();
      }

      function showSnapPreview(x: number, y: number, w: number, h: number) {
        snapPreview.style.left = x + 'px';
        snapPreview.style.top = y + 'px';
        snapPreview.style.width = w + 'px';
        snapPreview.style.height = h + 'px';
        snapPreview.classList.add('visible');
      }
      function hideSnapPreview() {
        snapPreview.classList.remove('visible');
      }

      /* =========================================================
         7. INTERACTIVE MINI-APPS & EMBEDDED WEB PANELS
         ========================================================= */
      function mountAppContent(container: HTMLElement, app: CatalogApp, win: RuntimeWindow) {
        if (app.builtin === 'browser') {
          const bookmarks = [
            { label: 'Wikipedia', url: 'https://en.m.wikipedia.org/wiki/Multitasking' },
            { label: 'OpenStreetMap', url: 'https://www.openstreetmap.org/export/embed.html?bbox=125.55%2C7.02%2C125.66%2C7.12&layer=mapnik' },
            { label: 'Archive', url: 'https://archive.org' },
            { label: 'Example', url: 'https://example.com' }
          ];
          const historyStack = [bookmarks[0].url];
          let historyIdx = 0;

          container.innerHTML = `
            <div style="display:flex;flex-direction:column;height:100%;">
              <div class="browser-bar">
                <button class="win-ctrl-btn" data-br="back" title="Back" aria-label="Back"><i data-lucide="arrow-left" style="width:14px;height:14px;"></i></button>
                <button class="win-ctrl-btn" data-br="fwd" title="Forward" aria-label="Forward"><i data-lucide="arrow-right" style="width:14px;height:14px;"></i></button>
                <button class="win-ctrl-btn" data-br="reload" title="Reload" aria-label="Reload"><i data-lucide="rotate-cw" style="width:13px;height:13px;"></i></button>
                <form data-br="form" style="flex:1;display:flex;gap:6px;min-width:0;">
                  <input class="browser-url-input" type="text" value="${escapeHtml(historyStack[0])}" placeholder="Enter URL or search Wikipedia…" aria-label="Browser address bar" />
                  <button type="submit" class="pill-action primary" style="padding:5px 10px;font-size:11.5px;">Go</button>
                </form>
                <a class="win-ctrl-btn" data-br="ext" href="${escapeHtml(historyStack[0])}" target="_blank" rel="noopener noreferrer" title="Open in new tab" aria-label="Open externally" style="text-decoration:none;">
                  <i data-lucide="external-link" style="width:13.5px;height:13.5px;"></i>
                </a>
              </div>
              <div class="browser-bookmarks">
                ${bookmarks.map(bm => `<button type="button" class="rsm-chip" data-bm="${escapeHtml(bm.url)}">${escapeHtml(bm.label)}</button>`).join('')}
              </div>
              <div data-br="notice" style="display:none;padding:12px 14px;background:var(--bg-hover);border-bottom:1px solid var(--border-subtle);font-size:12px;color:var(--text-secondary);align-items:center;justify-content:space-between;gap:10px;">
                <span>This site restricts embedded viewing. Open it directly in a new tab.</span>
                <a data-br="notice-ext" href="#" target="_blank" rel="noopener noreferrer" class="pill-action primary" style="padding:4px 10px;font-size:11px;text-decoration:none;">Open Tab</a>
              </div>
              <iframe class="web-frame" data-br="frame" src="${escapeHtml(historyStack[0])}" sandbox="allow-scripts allow-forms" referrerpolicy="no-referrer" title="Orbit Built-in Browser"></iframe>
            </div>
          `;

          const urlInput = requiredQuery(container, '.browser-url-input', HTMLInputElement);
          const frame = requiredQuery(container, '[data-br="frame"]', HTMLIFrameElement);
          const extLink = requiredQuery(container, '[data-br="ext"]', HTMLAnchorElement);
          const notice = requiredQuery(container, '[data-br="notice"]', HTMLElement);
          const noticeExt = requiredQuery(container, '[data-br="notice-ext"]', HTMLAnchorElement);

          function navigateTo(raw: string, pushHistory = true) {
            let target = (raw || '').trim();
            if (!target) return;
            if (!/^[a-z][a-z0-9+.-]*:/i.test(target) && !target.includes('.')) {
              target = 'https://en.m.wikipedia.org/wiki/Special:Search?search=' + encodeURIComponent(target);
            }
            const check = sanitizeAndInspectTarget(target, 'web');
            if (!check.valid || !check.url) {
              showToast(check.error || 'Invalid target');
              return;
            }
            urlInput.value = check.url;
            extLink.href = check.url;
            noticeExt.href = check.url;
            if (check.mode === 'external-fallback') {
              notice.style.display = 'flex';
            } else {
              notice.style.display = 'none';
            }
            frame.src = check.mode === 'sandboxed-iframe' ? check.url : 'about:blank';
            if (pushHistory) {
              historyStack.splice(historyIdx + 1);
              historyStack.push(check.url);
              historyIdx = historyStack.length - 1;
            }
          }

          requiredQuery(container, '[data-br="form"]', HTMLFormElement).addEventListener('submit', e => {
            e.preventDefault();
            navigateTo(urlInput.value, true);
          });
          requiredQuery(container, '[data-br="back"]', HTMLButtonElement).addEventListener('click', () => {
            if (historyIdx > 0) { historyIdx--; navigateTo(historyStack[historyIdx], false); }
          });
          requiredQuery(container, '[data-br="fwd"]', HTMLButtonElement).addEventListener('click', () => {
            if (historyIdx < historyStack.length - 1) { historyIdx++; navigateTo(historyStack[historyIdx], false); }
          });
          requiredQuery(container, '[data-br="reload"]', HTMLButtonElement).addEventListener('click', () => {
            navigateTo(historyStack[historyIdx], false);
          });
          container.querySelectorAll<HTMLElement>('[data-bm]').forEach(btn => {
            btn.addEventListener('click', () => navigateTo(btn.getAttribute('data-bm') || '', true));
          });
          return;
        }

        if (app.builtin === 'notes') {
          container.innerHTML = `
            <div class="mini-pad">
              <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:var(--text-muted);">
                <span id="${win.id}-chars">0 characters</span>
                <span>Auto-saved locally</span>
              </div>
              <textarea id="${win.id}-ta" class="notes-textarea" placeholder="Write notes, ideas, or snippets…"></textarea>
            </div>
          `;
          const ta = requiredQuery(container, `#${win.id}-ta`, HTMLTextAreaElement);
          const counter = requiredQuery(container, `#${win.id}-chars`, HTMLElement);
          ta.value = state.appData.notes || '';
          counter.textContent = `${ta.value.length} characters`;
          ta.addEventListener('input', () => {
            state.appData.notes = ta.value;
            counter.textContent = `${ta.value.length} characters`;
            saveState();
          });
          return;
        }

        if (app.builtin === 'tasks') {
          const renderTasks = () => {
            const list = state.appData.tasks || [];
            const doneCount = list.filter(t => t.done).length;
            container.innerHTML = `
              <div class="mini-pad">
                <form class="task-form" style="display:flex;gap:8px;">
                  <input class="text-input" type="text" placeholder="Add a task…" style="padding:7px 10px;" />
                  <button class="pill-action primary" type="submit" style="padding:7px 12px;">Add</button>
                </form>
                <div style="font-size:11.5px;color:var(--text-muted);">${doneCount} of ${list.length} completed</div>
                <div style="display:flex;flex-direction:column;gap:6px;overflow-y:auto;flex:1;">
                  ${list.map(t => `
                    <div class="task-row ${t.done ? 'done' : ''}">
                      <input type="checkbox" data-toggle="${t.id}" ${t.done ? 'checked' : ''} aria-label="Toggle task" />
                      <span style="flex:1;">${escapeHtml(t.text)}</span>
                      <button class="win-ctrl-btn" data-del="${t.id}" style="width:24px;height:24px;" aria-label="Delete task">
                        <i data-lucide="trash-2" style="width:12px;height:12px;"></i>
                      </button>
                    </div>
                  `).join('')}
                </div>
              </div>
            `;
            requiredQuery(container, '.task-form', HTMLFormElement).addEventListener('submit', e => {
              e.preventDefault();
              const inp = requiredQuery(container, 'input[type="text"]', HTMLInputElement);
              const val = inp.value.trim();
              if (!val) return;
              state.appData.tasks.unshift({ id: 't' + Date.now(), text: val, done: false });
              saveState();
              renderTasks();
            });
            container.querySelectorAll<HTMLInputElement>('[data-toggle]').forEach(cb => {
              cb.addEventListener('change', () => {
                const t = state.appData.tasks.find(x => x.id === cb.getAttribute('data-toggle'));
                if (t) { t.done = cb.checked; saveState(); renderTasks(); }
              });
            });
            container.querySelectorAll<HTMLElement>('[data-del]').forEach(btn => {
              btn.addEventListener('click', () => {
                state.appData.tasks = state.appData.tasks.filter(x => x.id !== btn.getAttribute('data-del'));
                saveState();
                renderTasks();
              });
            });
            refreshIcons();
          };
          renderTasks();
          return;
        }

        if (app.builtin === 'timer') {
          let totalSec = 25 * 60;
          let remaining = totalSec;
          let running = false;

          container.innerHTML = `
            <div class="mini-pad timer-ring-wrap">
              <div style="display:flex;gap:6px;">
                <button class="pill-action" data-preset="1500">25m Focus</button>
                <button class="pill-action" data-preset="300">5m Break</button>
                <button class="pill-action" data-preset="900">15m Sprint</button>
              </div>
              <div class="timer-digits" id="${win.id}-digits">25:00</div>
              <div style="display:flex;gap:8px;">
                <button class="pill-action primary" id="${win.id}-toggle">Start</button>
                <button class="pill-action" id="${win.id}-reset">Reset</button>
              </div>
            </div>
          `;
          const digits = requiredQuery(container, `#${win.id}-digits`, HTMLElement);
          const toggleBtn = requiredQuery(container, `#${win.id}-toggle`, HTMLButtonElement);
          const resetBtn = requiredQuery(container, `#${win.id}-reset`, HTMLButtonElement);

          const draw = () => {
            const m = String(Math.floor(remaining / 60)).padStart(2, '0');
            const s = String(remaining % 60).padStart(2, '0');
            digits.textContent = `${m}:${s}`;
            toggleBtn.textContent = running ? 'Pause' : 'Start';
          };

          toggleBtn.addEventListener('click', () => {
            if (running) {
              clearInterval(timerIntervals[win.id]);
              running = false;
            } else {
              running = true;
              timerIntervals[win.id] = setInterval(() => {
                if (remaining > 0) {
                  remaining--;
                  draw();
                } else {
                  clearInterval(timerIntervals[win.id]);
                  running = false;
                  draw();
                  showToast('Focus session complete!');
                }
              }, 1000);
            }
            draw();
          });

          resetBtn.addEventListener('click', () => {
            clearInterval(timerIntervals[win.id]);
            running = false;
            remaining = totalSec;
            draw();
          });

          container.querySelectorAll<HTMLElement>('[data-preset]').forEach(btn => {
            btn.addEventListener('click', () => {
              clearInterval(timerIntervals[win.id]);
              running = false;
              totalSec = Number(btn.getAttribute('data-preset'));
              remaining = totalSec;
              draw();
            });
          });
          return;
        }

        if (app.builtin === 'calculator') {
          let current = '0';
          let expr = '';
          const keys = ['C', '±', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', '.', '⌫', '='];
          container.innerHTML = `
            <div class="mini-pad">
              <div class="calc-display">
                <div class="calc-expr" id="${win.id}-expr"></div>
                <div class="calc-val" id="${win.id}-val">0</div>
              </div>
              <div class="calc-grid">
                ${keys.map(k => {
                  const cls = k === '=' ? 'eq' : (['÷','×','−','+','C','±','%'].includes(k) ? 'op' : '');
                  return `<button class="calc-btn ${cls}" data-key="${k}">${k}</button>`;
                }).join('')}
              </div>
            </div>
          `;
          const valEl = requiredQuery(container, `#${win.id}-val`, HTMLElement);
          const exprEl = requiredQuery(container, `#${win.id}-expr`, HTMLElement);
          const updateCalc = () => { valEl.textContent = current; exprEl.textContent = expr; };

          const evalSafe = calculate;

          container.querySelectorAll<HTMLElement>('[data-key]').forEach(btn => {
            btn.addEventListener('click', () => {
              const k = btn.getAttribute('data-key');
              if (k === null) return;
              if (k === 'C') { current = '0'; expr = ''; }
              else if (k === '⌫') { current = current.length > 1 ? current.slice(0, -1) : '0'; }
              else if (k === '±') { current = current.startsWith('-') ? current.slice(1) : (current === '0' ? '0' : '-' + current); }
              else if (k === '%') { current = String(Number(current) / 100); }
              else if (['÷','×','−','+'].includes(k)) { expr = (expr ? expr + ' ' : '') + current + ' ' + k; current = '0'; }
              else if (k === '=') {
                if (expr) {
                  const full = expr + ' ' + current;
                  current = evalSafe(full);
                  expr = '';
                }
              } else {
                if (k === '.' && current.includes('.')) return;
                current = (current === '0' && k !== '.') ? k : current + k;
              }
              updateCalc();
            });
          });
          return;
        }

        if (app.builtin === 'inspector') {
          container.innerHTML = `
            <div class="mini-pad" style="gap:14px;">
              <div>
                <h3 style="font-size:14px;font-weight:600;margin-bottom:4px;">Cross-Platform Capability Engine</h3>
                <p style="font-size:12px;color:var(--text-secondary);line-height:1.5;">
                  Orbit automatically detects OS multitasking boundaries and selects the compliant launch strategy—never pretending restricted native apps can run inside arbitrary frames.
                </p>
              </div>
              <table class="matrix-table">
                <thead>
                  <tr><th>Platform</th><th>Floating Panels</th><th>App Discovery &amp; Launch</th><th>Compliance</th></tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Web / PWA</strong></td>
                    <td><span class="status-chip status-ok">Full Engine</span></td>
                    <td>Sandboxed iframes + CSP external fallback</td>
                    <td>WCAG 2.2 AA</td>
                  </tr>
                  <tr>
                    <td><strong>Android</strong></td>
                    <td><span class="status-chip status-ok">Overlay + Split</span></td>
                    <td><code>PackageManager</code> + Activity Embedding</td>
                    <td>Play Policy Safe</td>
                  </tr>
                  <tr>
                    <td><strong>iPadOS</strong></td>
                    <td><span class="status-chip status-ok">Stage Manager</span></td>
                    <td>Universal Links, URL Schemes, In-App Web</td>
                    <td>App Store Safe</td>
                  </tr>
                  <tr>
                    <td><strong>iOS</strong></td>
                    <td><span class="status-chip status-warn">Adaptive Sheets</span></td>
                    <td>Universal Links + Shortcuts + In-App Panels</td>
                    <td>Sandbox Compliant</td>
                  </tr>
                </tbody>
              </table>
              <div class="cap-preview-box">
                <strong>Active Runtime:</strong> Web Spatial Engine · Viewport ${window.innerWidth}×${window.innerHeight}px · Reduced Motion: ${window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'On' : 'Off'} · Local Persistence: Active
              </div>
            </div>
          `;
          return;
        }

        // Web App / PWA / Deep Link handler
        const cap = sanitizeAndInspectTarget(app.url, app.type);
        if (cap.mode === 'sandboxed-iframe') {
          container.innerHTML = `
            <div class="web-toolbar">
              <span class="web-url-pill" title="${escapeHtml(cap.url)}">${escapeHtml(cap.url)}</span>
              <a href="${escapeHtml(cap.url)}" target="_blank" rel="noopener noreferrer" class="pill-action" style="padding:4px 10px;text-decoration:none;font-size:11px;">
                <i data-lucide="external-link" style="width:12px;height:12px;"></i>
                <span>Open External</span>
              </a>
            </div>
            <iframe class="web-frame" src="${escapeHtml(cap.url)}" sandbox="allow-scripts allow-forms" referrerpolicy="no-referrer" title="${escapeHtml(app.name)}"></iframe>
          `;
        } else {
          container.innerHTML = `
            <div class="mini-pad" style="align-items:center;justify-content:center;text-align:center;gap:14px;">
              <div class="app-tile-icon" style="background:${app.color};width:58px;height:58px;">
                <i data-lucide="${app.icon || 'globe'}" style="width:26px;height:26px;"></i>
              </div>
              <div>
                <h3 style="font-size:15px;font-weight:600;margin-bottom:6px;">${escapeHtml(app.name)}</h3>
                <p style="font-size:12.5px;color:var(--text-secondary);max-width:300px;line-height:1.5;">
                  ${escapeHtml(cap.reason || 'This application enforces framing restrictions or uses a native deep link.')}
                </p>
              </div>
              ${cap.url ? `
                <a href="${escapeHtml(cap.url)}" target="_blank" rel="noopener noreferrer" class="pill-action primary" style="text-decoration:none;">
                  <i data-lucide="external-link" style="width:14px;height:14px;"></i>
                  <span>Launch ${escapeHtml(app.name)}</span>
                </a>
              ` : ''}
            </div>
          `;
        }
      }

      /* =========================================================
         8. RENDER DOCK, WORKSPACE TABS & APPLICATION LIBRARY
         ========================================================= */
      function renderWorkspaces() {
        workspaceTabs.innerHTML = state.workspaces.map(ws => `
          <button class="ws-pill ${ws.id === state.activeWorkspaceId ? 'active' : ''}" data-ws-id="${ws.id}">
            <span class="ws-dot"></span>
            <span>${escapeHtml(ws.name)}</span>
          </button>
        `).join('');

        workspaceTabs.querySelectorAll<HTMLElement>('[data-ws-id]').forEach(btn => {
          btn.addEventListener('click', () => switchWorkspace(btn.getAttribute('data-ws-id')));
        });
      }

      function switchWorkspace(wsId: string|null) {
        const ws = state.workspaces.find(w => w.id === wsId);
        if (!ws) return;
        state.activeWorkspaceId = ws.id;
        saveState();

        // Clear current windows cleanly
        [...windows].forEach(w => closeWindow(w.id));
        renderWorkspaces();

        // Restore saved layout
        (ws.layout || []).forEach(item => {
          openApp(item.appId, { x: item.x, y: item.y, w: item.w, h: item.h });
        });
        showToast(`Switched to ${ws.name} workspace`);
      }

      function saveCurrentLayoutToWorkspace() {
        const ws = state.workspaces.find(w => w.id === state.activeWorkspaceId);
        if (!ws) return;
        ws.layout = windows.filter(w => !w.minimized).map(w => ({
          appId: w.appId, x: w.x, y: w.y, w: w.w, h: w.h
        }));
        saveState();
        showToast(`Saved ${ws.layout.length} window(s) to ${ws.name}`);
      }

      function renderDock() {
        const pinnedApps = state.apps.filter(a => a.pinned);
        const unpinnedOpen = windows
          .map(w => state.apps.find(a => a.id === w.appId))
          .filter((a): a is CatalogApp => a !== undefined && !a.pinned);

        const dockItems = [...pinnedApps, ...unpinnedOpen];

        dockBar.innerHTML = dockItems.map(app => {
          const win = windows.find(w => w.appId === app.id);
          const isRunning = !!win;
          const isFocused = win && win.id === focusedWindowId && !win.minimized;
          return `
            <button class="dock-item ${isRunning ? 'running' : ''} ${isFocused ? 'focused-app' : ''}"
                    data-dock-app="${app.id}"
                    style="background:${app.color};"
                    aria-label="${escapeHtml(app.name)}">
              <i data-lucide="${app.icon || 'app-window'}" style="width:20px;height:20px;"></i>
              <span class="dock-tooltip">${escapeHtml(app.name)}${win && win.minimized ? ' (Minimized)' : ''}</span>
              <span class="dock-indicator"></span>
            </button>
          `;
        }).join('') + `
          <div class="dock-sep" aria-hidden="true"></div>
          <button id="dockLibBtn" class="dock-item" style="background:var(--bg-active);color:var(--text-primary);" aria-label="Open App Library">
            <i data-lucide="layout-grid" style="width:19px;height:19px;"></i>
            <span class="dock-tooltip">App Library</span>
          </button>
        `;

        dockBar.querySelectorAll<HTMLElement>('[data-dock-app]').forEach(btn => {
          const appId = btn.getAttribute('data-dock-app');
          btn.addEventListener('click', () => {
            const win = windows.find(w => w.appId === appId);
            if (win && win.id === focusedWindowId && !win.minimized) {
              minimizeWindow(win.id);
            } else {
              openApp(appId);
            }
          });
          btn.addEventListener('contextmenu', e => {
            e.preventDefault();
            openAppContextMenu(e.clientX, e.clientY, appId);
          });
        });

        const dLib = document.getElementById('dockLibBtn');
        if (dLib) dLib.addEventListener('click', () => openModal('libraryOverlay'));
        refreshIcons();
      }

      function renderLibrary() {
        const grid = requiredId('libraryGrid', HTMLElement);
        const q = (requiredId('libSearchInput', HTMLInputElement).value || '').trim().toLowerCase();

        // Determine apps inside folders
        const folderedIds = new Set(state.folders.flatMap(f => f.appIds));
        let tilesHtml = '';

        // Folders (shown in All or Folders tab)
        if (libFilter === 'all' || libFilter === 'folders') {
          const matchingFolders = state.folders.filter(f => !q || f.name.toLowerCase().includes(q));
          tilesHtml += matchingFolders.map(folder => {
            const previewApps = folder.appIds.slice(0, 4).map(id => state.apps.find(a => a.id === id)).filter((value): value is NonNullable<typeof value> => value != null);
            return `
              <div class="app-tile" data-folder-id="${folder.id}" tabindex="0" role="button" aria-label="Folder ${escapeHtml(folder.name)}">
                <div class="app-tile-icon" style="background:transparent;box-shadow:none;">
                  <div class="folder-mini-grid">
                    ${previewApps.map(a => `<div class="folder-mini-dot" style="background:${a.color};"><i data-lucide="${a.icon}" style="width:10px;height:10px;"></i></div>`).join('')}
                  </div>
                </div>
                <span class="app-tile-name">${escapeHtml(folder.name)}</span>
              </div>
            `;
          }).join('');
        }

        // Apps
        if (libFilter !== 'folders') {
          let list = state.apps;
          if (libFilter === 'favorites') list = list.filter(a => a.favorite);
          else if (libFilter === 'recent') list = state.recentIds.map(id => state.apps.find(a => a.id === id)).filter((value): value is NonNullable<typeof value> => value != null);
          else if (libFilter === 'all' && !q) list = list.filter(a => !folderedIds.has(a.id));

          if (q) list = list.filter(a => a.name.toLowerCase().includes(q));

          tilesHtml += list.map(app => `
            <div class="app-tile" draggable="true" data-lib-app="${app.id}" tabindex="0" role="button" aria-label="Launch ${escapeHtml(app.name)}">
              ${app.favorite ? '<span class="fav-star" title="Favorite"><i data-lucide="star" style="width:11px;height:11px;fill:#f59e0b;"></i></span>' : ''}
              <div class="app-tile-icon" style="background:${app.color};">
                <i data-lucide="${app.icon || 'app-window'}" style="width:22px;height:22px;"></i>
              </div>
              <span class="app-tile-name">${escapeHtml(app.name)}</span>
            </div>
          `).join('');
        }

        grid.innerHTML = tilesHtml || `<div style="grid-column:1/-1;text-align:center;padding:32px;color:var(--text-muted);font-size:13px;">No matching apps or folders.</div>`;

        // Attach tile events + drag-to-folder creation
        grid.querySelectorAll<HTMLElement>('[data-folder-id]').forEach(tile => {
          const fid = tile.getAttribute('data-folder-id');
          tile.addEventListener('click', () => openFolderModal(fid));
          tile.addEventListener('dragover', e => { e.preventDefault(); tile.classList.add('drag-over'); });
          tile.addEventListener('dragleave', () => tile.classList.remove('drag-over'));
          tile.addEventListener('drop', e => {
            e.preventDefault();
            tile.classList.remove('drag-over');
            const draggedAppId = e.dataTransfer?.getData('text/plain');
            if (draggedAppId) addAppToFolder(draggedAppId, fid);
          });
        });

        grid.querySelectorAll<HTMLElement>('[data-lib-app]').forEach(tile => {
          const appId = tile.getAttribute('data-lib-app');
          tile.addEventListener('click', () => {
            closeAllModals();
            openApp(appId);
          });
          tile.addEventListener('contextmenu', e => {
            e.preventDefault();
            openAppContextMenu(e.clientX, e.clientY, appId);
          });
          tile.addEventListener('dragstart', e => {
            if (appId) e.dataTransfer?.setData('text/plain', appId);
          });
          tile.addEventListener('dragover', e => {
            e.preventDefault();
            tile.classList.add('drag-over');
          });
          tile.addEventListener('dragleave', () => tile.classList.remove('drag-over'));
          tile.addEventListener('drop', e => {
            e.preventDefault();
            tile.classList.remove('drag-over');
            const sourceId = e.dataTransfer?.getData('text/plain');
            if (sourceId && sourceId !== appId) {
              createFolderFromApps(sourceId, appId);
            }
          });
        });

        refreshIcons();
      }

      function createFolderFromApps(idA: string|null, idB: string|null) {
        if (!idA || !idB || idA === idB || !state.apps.some(a => a.id === idA) || !state.apps.some(a => a.id === idB)) return;
        // Remove from existing folders if any
        state.folders.forEach(f => { f.appIds = f.appIds.filter(id => id !== idA && id !== idB); });
        state.folders = state.folders.filter(f => f.appIds.length > 0);
        state.folders.push({
          id: 'folder-' + Date.now(),
          name: 'New Folder',
          appIds: [idA, idB]
        });
        saveState();
        renderLibrary();
        showToast('Created folder from dragged apps');
      }

      function addAppToFolder(appId: string|null, folderId: string|null) {
        if (!appId || !state.apps.some(a => a.id === appId)) return;
        const folder = state.folders.find(f => f.id === folderId);
        if (!folder || folder.appIds.includes(appId)) return;
        state.folders.forEach(f => { f.appIds = f.appIds.filter(id => id !== appId); });
        folder.appIds.push(appId);
        saveState();
        renderLibrary();
        showToast(`Added to ${folder.name}`);
      }

      function openFolderModal(folderId: string|null) {
        const folder = state.folders.find(f => f.id === folderId);
        if (!folder) return;
        activeFolderId = folder.id;
        const nameInput = requiredId('folderNameInput', HTMLInputElement);
        nameInput.value = folder.name;
        const grid = requiredId('folderGrid', HTMLElement);
        const apps = folder.appIds.map(id => state.apps.find(a => a.id === id)).filter((value): value is NonNullable<typeof value> => value != null);
        grid.innerHTML = apps.map(app => `
          <div class="app-tile" data-f-app="${app.id}" tabindex="0" role="button">
            <div class="app-tile-icon" style="background:${app.color};">
              <i data-lucide="${app.icon || 'app-window'}" style="width:22px;height:22px;"></i>
            </div>
            <span class="app-tile-name">${escapeHtml(app.name)}</span>
          </div>
        `).join('');
        grid.querySelectorAll<HTMLElement>('[data-f-app]').forEach(t => {
          t.addEventListener('click', () => {
            closeAllModals();
            openApp(t.getAttribute('data-f-app'));
          });
        });
        openModal('folderOverlay');
        refreshIcons();
      }

      /* =========================================================
         9. CONTEXT MENU & UNIVERSAL SEARCH
         ========================================================= */
      function openAppContextMenu(x: number, y: number, appId: string|null) {
        const app = state.apps.find(a => a.id === appId);
        if (!app) return;
        contextMenu.innerHTML = `
          <button class="ctx-item" data-ctx="open"><i data-lucide="app-window" style="width:14px;height:14px;"></i> Open Floating</button>
          <button class="ctx-item" data-ctx="split-left"><i data-lucide="panel-left" style="width:14px;height:14px;"></i> Open Split Left</button>
          <button class="ctx-item" data-ctx="split-right"><i data-lucide="panel-right" style="width:14px;height:14px;"></i> Open Split Right</button>
          <button class="ctx-item" data-ctx="pin"><i data-lucide="pin" style="width:14px;height:14px;"></i> ${app.pinned ? 'Unpin from Dock' : 'Pin to Dock'}</button>
          <button class="ctx-item" data-ctx="fav"><i data-lucide="star" style="width:14px;height:14px;"></i> ${app.favorite ? 'Remove Favorite' : 'Add to Favorites'}</button>
          ${app.type !== 'builtin' ? '<button class="ctx-item danger" data-ctx="delete"><i data-lucide="trash-2" style="width:14px;height:14px;"></i> Remove App</button>' : ''}
        `;
        contextMenu.style.left = Math.min(x, window.innerWidth - 210) + 'px';
        contextMenu.style.top = Math.min(y, window.innerHeight - 230) + 'px';
        contextMenu.classList.add('open');

        contextMenu.querySelectorAll<HTMLElement>('[data-ctx]').forEach(btn => {
          btn.addEventListener('click', () => {
            const act = btn.getAttribute('data-ctx');
            contextMenu.classList.remove('open');
            if (act === 'open') { closeAllModals(); openApp(appId); }
            else if (act === 'split-left') { closeAllModals(); openApp(appId); const w = windows.find(x => x.appId === appId); if (w) snapWindow(w.id, 'left'); }
            else if (act === 'split-right') { closeAllModals(); openApp(appId); const w = windows.find(x => x.appId === appId); if (w) snapWindow(w.id, 'right'); }
            else if (act === 'pin') { app.pinned = !app.pinned; saveState(); renderDock(); showToast(app.pinned ? 'Pinned to dock' : 'Unpinned from dock'); }
            else if (act === 'fav') { app.favorite = !app.favorite; saveState(); renderLibrary(); }
            else if (act === 'delete') {
              state.apps = state.apps.filter(a => a.id !== appId);
              state.folders.forEach(f => { f.appIds = f.appIds.filter(id => id !== appId); });
              const w = windows.find(x => x.appId === appId);
              if (w) closeWindow(w.id);
              saveState(); renderDock(); renderLibrary();
              showToast(`Removed ${app.name}`);
            }
          });
        });
        refreshIcons();
      }

      function renderSearch(query: string) {
        const q = (query || '').trim().toLowerCase();
        const container = requiredId('searchResults', HTMLElement);

        const matchingApps = state.apps.filter(a => !q || a.name.toLowerCase().includes(q));
        const commands = [
          { id: 'cmd-split', title: 'Auto-Tile Open Windows', sub: 'Arrange active windows side-by-side', icon: 'columns-2', run: autoTileWindows },
          { id: 'cmd-theme', title: 'Toggle Light / Dark Theme', sub: 'Switch interface appearance', icon: 'sun-moon', run: () => { state.settings.theme = resolveTheme(state.settings.theme) === 'dark' ? 'light' : 'dark'; applySettings(); } },
          { id: 'cmd-bubble', title: 'Switch Launcher to Floating Bubble', sub: 'Compact floating orb dock', icon: 'circle-dot', run: () => { state.settings.dockPosition = 'bubble'; applySettings(); } },
          { id: 'cmd-bottom', title: 'Switch Launcher to Bottom Dock', sub: 'Centered spatial dock', icon: 'dock', run: () => { state.settings.dockPosition = 'bottom'; applySettings(); } },
          { id: 'cmd-add', title: 'Add Custom App or Website URL', sub: 'Register a web app, PWA, or deep link', icon: 'plus-circle', run: () => openModal('addAppOverlay') },
          { id: 'cmd-save', title: 'Save Current Workspace Layout', sub: 'Persist open window coordinates', icon: 'bookmark-plus', run: saveCurrentLayoutToWorkspace }
        ].filter(c => !q || c.title.toLowerCase().includes(q) || c.sub.toLowerCase().includes(q));

        let html = '';
        if (matchingApps.length) {
          html += `<div class="search-group-label">Applications</div>`;
          html += matchingApps.map(a => `
            <button class="search-row" data-s-app="${a.id}">
              <div class="search-row-left">
                <span class="win-app-icon" style="background:${a.color};width:28px;height:28px;border-radius:8px;">
                  <i data-lucide="${a.icon}" style="width:14px;height:14px;"></i>
                </span>
                <div>
                  <div class="search-row-title">${escapeHtml(a.name)}</div>
                  <div class="search-row-sub">${a.type === 'builtin' ? 'Built-in Spatial Panel' : escapeHtml(a.url || 'Shortcut')}</div>
                </div>
              </div>
              <span class="kbd-hint">Open</span>
            </button>
          `).join('');
        }

        if (commands.length) {
          html += `<div class="search-group-label">Commands</div>`;
          html += commands.map(c => `
            <button class="search-row" data-s-cmd="${c.id}">
              <div class="search-row-left">
                <span class="win-app-icon" style="background:var(--bg-active);color:var(--text-primary);width:28px;height:28px;border-radius:8px;">
                  <i data-lucide="${c.icon}" style="width:14px;height:14px;"></i>
                </span>
                <div>
                  <div class="search-row-title">${escapeHtml(c.title)}</div>
                  <div class="search-row-sub">${escapeHtml(c.sub)}</div>
                </div>
              </div>
              <span class="kbd-hint">Run</span>
            </button>
          `).join('');
        }

        container.innerHTML = html || `<div style="padding:24px;text-align:center;color:var(--text-muted);font-size:13px;">No results for "${escapeHtml(q)}"</div>`;

        container.querySelectorAll<HTMLElement>('[data-s-app]').forEach(row => {
          row.addEventListener('click', () => {
            closeAllModals();
            openApp(row.getAttribute('data-s-app'));
          });
        });
        container.querySelectorAll<HTMLElement>('[data-s-cmd]').forEach(row => {
          const cmd = commands.find(c => c.id === row.getAttribute('data-s-cmd'));
          row.addEventListener('click', () => {
            closeAllModals();
            if (cmd) cmd.run();
          });
        });
        refreshIcons();
      }

      function autoTileWindows() {
        const openWins = windows.filter(w => !w.minimized);
        if (!openWins.length) { showToast('No open windows to tile'); return; }
        const b = getSafeBounds();
        const count = openWins.length;
        const gap = 12;
        const tiles = computeAutoTileRects(count,b,gap);
        openWins.forEach((w, i) => {
          Object.assign(w, tiles[i]);
          w.maximized = false;
          animateWindowRect(w);
        });
        showToast(`Tiled ${count} window(s)`);
      }

      function renderOverview() {
        const grid = requiredId('overviewGrid', HTMLElement);
        if (!windows.length) {
          grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:48px;color:var(--text-secondary);">No active windows open. Launch an app from the dock or library.</div>`;
          return;
        }
        grid.innerHTML = windows.map(w => {
          const app = state.apps.find(a => a.id === w.appId) || { name: 'App', color: '#3b82f6', icon: 'app-window' };
          return `
            <div class="overview-card" data-ov-win="${w.id}">
              <div style="display:flex;align-items:center;justify-content:space-between;">
                <div style="display:flex;align-items:center;gap:10px;">
                  <span class="win-app-icon" style="background:${app.color};width:28px;height:28px;border-radius:8px;">
                    <i data-lucide="${app.icon}" style="width:14px;height:14px;"></i>
                  </span>
                  <div>
                    <div style="font-size:13.5px;font-weight:600;">${escapeHtml(app.name)}</div>
                    <div style="font-size:11px;color:var(--text-muted);">${w.minimized ? 'Minimized' : `${w.w} × ${w.h}px`}</div>
                  </div>
                </div>
                <button class="win-ctrl-btn close" data-ov-close="${w.id}" aria-label="Close window">
                  <i data-lucide="x" style="width:14px;height:14px;"></i>
                </button>
              </div>
            </div>
          `;
        }).join('');

        grid.querySelectorAll<HTMLElement>('[data-ov-win]').forEach(card => {
          card.addEventListener('click', e => {
            if ((e.target instanceof Element ? e.target : null)?.closest('[data-ov-close]')) return;
            const id = card.getAttribute('data-ov-win');
            const w = windows.find(x => x.id === id);
            if (w) { w.minimized = false; focusWindow(w.id); syncWindowDOM(w); }
            requiredId('overviewOverlay', HTMLElement).classList.remove('open');
            updateStageMeta();
          });
        });
        grid.querySelectorAll<HTMLElement>('[data-ov-close]').forEach(btn => {
          btn.addEventListener('click', e => {
            e.stopPropagation();
            closeWindow(btn.getAttribute('data-ov-close'));
            renderOverview();
          });
        });
        refreshIcons();
      }

      /* =========================================================
         10. MODALS, EVENTS & KEYBOARD SHORTCUTS
         ========================================================= */
      function openModal(id: string) {
        closeAllModals();
        const el = document.getElementById(id);
        if (!el) return;
        el.classList.add('open');
        if (id === 'searchOverlay') {
          const inp = requiredId('searchInput', HTMLInputElement);
          inp.value = '';
          renderSearch('');
          setTimeout(() => inp.focus(), 40);
        } else if (id === 'libraryOverlay') {
          renderLibrary();
        }
      }

      function closeAllModals() {
        document.querySelectorAll<HTMLElement>('.overlay-backdrop.open').forEach(el => el.classList.remove('open'));
        requiredId('settingsDrawer', HTMLElement).classList.remove('open');
        requiredId('overviewOverlay', HTMLElement).classList.remove('open');
        contextMenu.classList.remove('open');
      }

      function escapeHtml(str: unknown) {
        return String(str || '').replace(/[&<>"']/g, m => ({
          '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        } as Record<string,string>)[m] ?? m);
      }

      // Wire top bar buttons
      
      requiredId('saveLayoutBtn', HTMLButtonElement).addEventListener('click', saveCurrentLayoutToWorkspace);
      requiredId('openSearchBtn', HTMLButtonElement).addEventListener('click', () => openModal('searchOverlay'));
      requiredId('openLibraryBtn', HTMLButtonElement).addEventListener('click', () => openModal('libraryOverlay'));
      requiredId('openSettingsBtn', HTMLButtonElement).addEventListener('click', () => {
        const d = requiredId('settingsDrawer', HTMLElement);
        const wasOpen = d.classList.contains('open');
        closeAllModals();
        if (!wasOpen) d.classList.add('open');
      });
      requiredId('closeSettingsBtn', HTMLButtonElement).addEventListener('click', () => requiredId('settingsDrawer', HTMLElement).classList.remove('open'));

      requiredId('overviewBtn', HTMLButtonElement).addEventListener('click', () => {
        const ov = requiredId('overviewOverlay', HTMLElement);
        if (ov.classList.contains('open')) {
          ov.classList.remove('open');
        } else {
          closeAllModals();
          renderOverview();
          ov.classList.add('open');
        }
      });
      requiredId('closeOverviewBtn', HTMLButtonElement).addEventListener('click', () => requiredId('overviewOverlay', HTMLElement).classList.remove('open'));
      requiredId('tileAllBtn', HTMLButtonElement).addEventListener('click', () => {
        requiredId('overviewOverlay', HTMLElement).classList.remove('open');
        autoTileWindows();
      });
      requiredId('closeAllWinsBtn', HTMLButtonElement).addEventListener('click', () => {
        [...windows].forEach(w => closeWindow(w.id));
        renderOverview();
      });

      // Empty stage quick actions
      requiredId('quickDemoLayoutBtn', HTMLButtonElement).addEventListener('click', () => switchWorkspace('ws-focus'));
      requiredId('quickOpenLibBtn', HTMLButtonElement).addEventListener('click', () => openModal('libraryOverlay'));
      requiredId('quickAddAppBtn', HTMLButtonElement).addEventListener('click', () => openModal('addAppOverlay'));

      // Bubble & Edge toggles
      requiredId('bubbleTrigger', HTMLButtonElement).addEventListener('click', () => dockShell.classList.toggle('expanded'));
      requiredId('edgeHandle', HTMLButtonElement).addEventListener('click', () => dockShell.classList.toggle('expanded'));

      // Backdrop click closes modal
      document.querySelectorAll<HTMLElement>('.overlay-backdrop').forEach(ov => {
        ov.addEventListener('click', e => { if (e.target === ov) closeAllModals(); });
      });
      document.addEventListener('click', e => {
        if (!(e.target instanceof Element ? e.target : null)?.closest('#contextMenu')) contextMenu.classList.remove('open');
        if (!(e.target instanceof Element ? e.target : null)?.closest('#ratioMenu') && !(e.target instanceof Element ? e.target : null)?.closest('[data-action="ratio"]')) {
          const rm = requiredId('ratioMenu', HTMLElement);
          if (rm) rm.classList.remove('open');
        }
      });

      // Search & Library filter inputs
      requiredId('searchInput', HTMLInputElement).addEventListener('input', e => renderSearch(requiredId('searchInput', HTMLInputElement).value));
      requiredId('libSearchInput', HTMLInputElement).addEventListener('input', renderLibrary);
      requiredId('closeLibraryBtn', HTMLButtonElement).addEventListener('click', closeAllModals);
      requiredId('libAddAppBtn', HTMLButtonElement).addEventListener('click', () => openModal('addAppOverlay'));

      document.querySelectorAll<HTMLElement>('[data-lib-filter]').forEach(tab => {
        tab.addEventListener('click', () => {
          document.querySelectorAll<HTMLElement>('[data-lib-filter]').forEach(t => t.classList.remove('active'));
          tab.classList.add('active');
          libFilter = tab.getAttribute('data-lib-filter') || 'all';
          renderLibrary();
        });
      });

      // Folder modal controls
      requiredId('closeFolderBtn', HTMLButtonElement).addEventListener('click', closeAllModals);
      requiredId('folderNameInput', HTMLInputElement).addEventListener('input', e => {
        const f = state.folders.find(x => x.id === activeFolderId);
        if (f) { f.name = requiredId('folderNameInput', HTMLInputElement).value || 'Folder'; saveState(); }
      });
      requiredId('ungroupFolderBtn', HTMLButtonElement).addEventListener('click', () => {
        state.folders = state.folders.filter(f => f.id !== activeFolderId);
        saveState();
        closeAllModals();
        openModal('libraryOverlay');
        showToast('Folder ungrouped');
      });

      // Add App form + live Capability Detection preview
      const appUrlInput = requiredId('appUrlInput', HTMLInputElement);
      const appTypeSelect = requiredId('appTypeSelect', HTMLSelectElement);
      const capabilityPreview = requiredId('capabilityPreview', HTMLElement);

      function updateCapPreview() {
        const res = sanitizeAndInspectTarget(appUrlInput.value, appTypeSelect.value);
        if (!res.valid) {
          capabilityPreview.innerHTML = `<strong style="color:#f43f5e;">Blocked / Invalid:</strong> ${escapeHtml(res.error)}`;
        } else {
          capabilityPreview.innerHTML = `<strong>Capability Engine (${escapeHtml(res.badge)}):</strong> ${escapeHtml(res.reason)}`;
        }
      }
      appUrlInput.addEventListener('input', updateCapPreview);
      appTypeSelect.addEventListener('change', updateCapPreview);
      requiredId('closeAddAppBtn', HTMLButtonElement).addEventListener('click', closeAllModals);
      requiredId('cancelAddAppBtn', HTMLButtonElement).addEventListener('click', closeAllModals);

      requiredId('addAppForm', HTMLFormElement).addEventListener('submit', e => {
        e.preventDefault();
        const name = requiredId('appNameInput', HTMLInputElement).value.trim();
        const type = appTypeSelect.value;
        const url = appUrlInput.value.trim();
        const icon = requiredId('appIconSelect', HTMLSelectElement).value;
        const color = requiredId('appColorSelect', HTMLSelectElement).value;

        const check = sanitizeAndInspectTarget(url, type);
        if (!name || !check.valid) {
          showToast(check.error || 'Please provide a valid app name and target.');
          return;
        }

        const newApp = {
          id: 'app-' + Date.now(),
          name,
          type,
          url: check.url,
          icon,
          color,
          pinned: true,
          favorite: false,
          defaultSize: { w: 520, h: 460 }
        };
        if (state.apps.length >= 300) { showToast('App library limit reached'); return; }
        state.apps.push(newApp);
        saveState();
        renderDock();
        closeAllModals();
        openApp(newApp.id);
        requiredId('addAppForm', HTMLFormElement).reset();
        showToast(`Added ${name} to workspace`);
      });

      // Personalization controls
      document.querySelectorAll<HTMLElement>('[data-setting]').forEach(group => {
        const key = group.getAttribute('data-setting');
        group.querySelectorAll<HTMLElement>('[data-val]').forEach(btn => {
          btn.addEventListener('click', () => {
            const value = btn.getAttribute('data-val');
            if (!settingKey(key) || value === null || !choices[key].includes(value)) return;
            state.settings[key] = value;
            applySettings();
      syncPermissionsUI();
          });
        });
      });

      // Safe two-step Reset button (no window.confirm)
      const resetBtn = requiredId('resetAllBtn', HTMLButtonElement);
      resetBtn.addEventListener('click', () => {
        if (!resetConfirmPending) {
          resetConfirmPending = true;
          resetBtn.textContent = 'Confirm Reset';
          setTimeout(() => { resetConfirmPending = false; resetBtn.textContent = 'Reset'; }, 3500);
          return;
        }
        resetConfirmPending = false;
        resetBtn.textContent = 'Reset';
        try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
        state = structuredClone(DEFAULT_STATE);
        applySettings();
        switchWorkspace('ws-focus');
        showToast('Workspace reset to defaults');
      });

      // Global Keyboard Shortcuts
      document.addEventListener('keydown', e => {
        const mod = e.metaKey || e.ctrlKey;
        if (mod && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          openModal('searchOverlay');
        } else if (mod && e.key.toLowerCase() === 'l') {
          e.preventDefault();
          openModal('libraryOverlay');
        } else if (e.key === 'Escape') {
          const fsWin = windows.find(w => w.fullscreen);
          if (fsWin) toggleMaximize(fsWin.id);
          closeAllModals();
        } else if (e.altKey && focusedWindowId) {
          if (e.key === 'ArrowLeft')  { e.preventDefault(); snapWindow(focusedWindowId, 'left'); }
          if (e.key === 'ArrowRight') { e.preventDefault(); snapWindow(focusedWindowId, 'right'); }
          if (e.key === 'ArrowUp')    { e.preventDefault(); toggleMaximize(focusedWindowId); }
          if (e.key.toLowerCase() === 'm') { e.preventDefault(); minimizeWindow(focusedWindowId); }
          if (e.key.toLowerCase() === 'w') { e.preventDefault(); closeWindow(focusedWindowId); }
        }
      });

      // Keep windows inside bounds on viewport resize
      window.addEventListener('resize', () => {
        windows.forEach(w => {
          const c = clampWindowRect(w);
          w.x = c.x; w.y = c.y; w.w = c.w; w.h = c.h;
          syncWindowDOM(w);
        });
      });

      // Live Clock
      function updateClock() {
        const now = new Date();
        requiredId('clockPill', HTMLElement).textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      }
      updateClock();
      setInterval(updateClock, 15000);

      /* =========================================================
         11. FLOATING RIGHT-SIDE EDGE MENU (REAL APP LAUNCHER)
         ========================================================= */
      const rightEdgeHandle = requiredId('rightEdgeHandle', HTMLButtonElement);
      const rightSideMenu = requiredId('rightSideMenu', HTMLElement);
      const rsmSearchInput = requiredId('rsmSearchInput', HTMLInputElement);
      const rsmAppList = requiredId('rsmAppList', HTMLElement);
      const rsmAppCount = requiredId('rsmAppCount', HTMLElement);
      let rsmFilter = 'all';

      function toggleRightSideMenu(forceOpen?: boolean) {
        const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : !rightSideMenu.classList.contains('open');
        rightSideMenu.classList.toggle('open', shouldOpen);
        rightEdgeHandle.classList.toggle('hidden-handle', shouldOpen);
        rightEdgeHandle.setAttribute('aria-expanded', String(shouldOpen));
        if (shouldOpen) {
          renderRightSideMenu();
          setTimeout(() => rsmSearchInput.focus(), 60);
        }
      }

      function renderRightSideMenu() {
        if (renderRightSideMenuPermissionGate()) return;
        const q = (rsmSearchInput.value || '').trim().toLowerCase();
        let list = [...state.apps];
        if (rsmFilter === 'favorites') list = list.filter(a => a.favorite);
        else if (rsmFilter === 'builtin') list = list.filter(a => a.type === 'builtin');
        else if (rsmFilter === 'external') list = list.filter(a => a.type !== 'builtin');

        if (q) list = list.filter(a => a.name.toLowerCase().includes(q) || (a.url || '').toLowerCase().includes(q));
        list.sort((a, b) => a.name.localeCompare(b.name));

        rsmAppCount.textContent = String(list.length);

        rsmAppList.innerHTML = list.map(app => {
          const cap = app.type === 'builtin'
            ? { badge: 'Floating Panel' }
            : sanitizeAndInspectTarget(app.url, app.type);
          const isOpen = windows.some(w => w.appId === app.id && !w.minimized);
          return `
            <div class="rsm-app-row" data-rsm-launch="${app.id}" role="listitem" tabindex="0">
              <div class="rsm-app-main">
                ${rsmMultiMode ? `<input type="checkbox" class="rsm-check" data-rsm-check="${app.id}" ${rsmSelectedIds.has(app.id) ? 'checked' : ''} aria-label="Select ${escapeHtml(app.name)}" />` : ''}
                <span class="rsm-app-icon" style="background:${app.color};">
                  <i data-lucide="${app.icon || 'app-window'}" style="width:17px;height:17px;"></i>
                </span>
                <div class="rsm-app-info">
                  <span class="rsm-app-name">${escapeHtml(app.name)}${isOpen ? ' •' : ''}</span>
                  <span class="rsm-app-meta">${escapeHtml(cap.badge || 'App')}</span>
                </div>
              </div>
              <div class="rsm-row-actions">
                <button class="win-ctrl-btn" data-rsm-split="${app.id}" title="Open Split Right" aria-label="Open ${escapeHtml(app.name)} Split Right">
                  <i data-lucide="panel-right" style="width:13px;height:13px;"></i>
                </button>
                ${app.url ? `
                  <a class="win-ctrl-btn" href="${escapeHtml(app.url)}" target="_blank" rel="noopener noreferrer" data-rsm-ext="true" title="Open directly in new tab" aria-label="Open ${escapeHtml(app.name)} directly" style="text-decoration:none;">
                    <i data-lucide="external-link" style="width:13px;height:13px;"></i>
                  </a>
                ` : ''}
              </div>
            </div>
          `;
        }).join('') || `<div style="padding:24px;text-align:center;color:var(--text-muted);font-size:12.5px;">No matching apps found.</div>`;

        rsmAppList.querySelectorAll<HTMLElement>('[data-rsm-launch]').forEach(row => {
          const id = row.getAttribute('data-rsm-launch');
          if (!id) return;
          row.addEventListener('click', e => {
            if ((e.target instanceof Element ? e.target : null)?.closest('[data-rsm-split]') || (e.target instanceof Element ? e.target : null)?.closest('[data-rsm-ext]')) return;
            if (rsmMultiMode) {
              if (rsmSelectedIds.has(id)) rsmSelectedIds.delete(id);
              else rsmSelectedIds.add(id);
              updateMultiBarUI();
              renderRightSideMenu();
              return;
            }
            openApp(id);
            toggleRightSideMenu(false);
          });
          row.addEventListener('keydown', e => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openApp(id);
              toggleRightSideMenu(false);
            }
          });
          row.addEventListener('contextmenu', e => {
            e.preventDefault();
            openAppContextMenu(e.clientX, e.clientY, id);
          });
        });

        rsmAppList.querySelectorAll<HTMLElement>('[data-rsm-split]').forEach(btn => {
          btn.addEventListener('click', e => {
            e.stopPropagation();
            const id = btn.getAttribute('data-rsm-split');
            openApp(id);
            const w = windows.find(x => x.appId === id);
            if (w) snapWindow(w.id, 'right');
            toggleRightSideMenu(false);
          });
        });

        refreshIcons();
      }

      rightEdgeHandle.addEventListener('click', () => toggleRightSideMenu(true));
      requiredId('closeRightSideMenuBtn', HTMLButtonElement).addEventListener('click', () => toggleRightSideMenu(false));
      rsmSearchInput.addEventListener('input', renderRightSideMenu);
      requiredId('rsmAddAppBtn', HTMLButtonElement).addEventListener('click', () => {
        toggleRightSideMenu(false);
        openModal('addAppOverlay');
      });
      document.querySelectorAll<HTMLElement>('[data-rsm-filter]').forEach(chip => {
        chip.addEventListener('click', () => {
          document.querySelectorAll<HTMLElement>('[data-rsm-filter]').forEach(c => c.classList.remove('active'));
          chip.classList.add('active');
          rsmFilter = chip.getAttribute('data-rsm-filter') || 'all';
          renderRightSideMenu();
        });
      });

      // Swipe-from-right-edge touch gesture to reveal the Floating Side Menu over any active app
      let touchStartX: number|null = null;
      document.addEventListener('touchstart', e => {
        if (e.touches.length === 1 && e.touches[0].clientX >= window.innerWidth - 34) {
          touchStartX = e.touches[0].clientX;
        } else {
          touchStartX = null;
        }
      }, { passive: true });
      document.addEventListener('touchend', e => {
        if (touchStartX !== null && e.changedTouches.length === 1) {
          const dx = touchStartX - e.changedTouches[0].clientX;
          if (dx > 36) toggleRightSideMenu(true);
        }
        touchStartX = null;
      }, { passive: true });

      // Click outside side menu closes it cleanly
      document.addEventListener('pointerdown', e => {
        if (rightSideMenu.classList.contains('open') && !(e.target instanceof Element ? e.target : null)?.closest('#rightSideMenu') && !(e.target instanceof Element ? e.target : null)?.closest('#rightEdgeHandle')) {
          toggleRightSideMenu(false);
        }
      });

      // Alt+Space shortcut toggles the floating right-side app menu
      document.addEventListener('keydown', e => {
        if (e.altKey && e.code === 'Space') {
          e.preventDefault();
          toggleRightSideMenu();
        } else if (e.key === 'Escape' && rightSideMenu.classList.contains('open')) {
          toggleRightSideMenu(false);
        }
      });

      /* =========================================================
         12. SCREEN RATIO PRESETS, EXIT LAUNCHER & DEVICE APPS SYNC
         ========================================================= */
      const ratioMenu = requiredId('ratioMenu', HTMLElement);
      const RATIO_PRESETS = [
        { id: 'flip',   label: 'Flip Portrait ↔ Landscape', flip: true },
        { id: 'up50',   label: 'Top Half (50% Up)',     snap: 'top-half' },
        { id: 'down50', label: 'Bottom Half (50% Down)',snap: 'bottom-half' },
        { id: 'half',   label: 'Left Half (50%)',       snap: 'left' },
        { id: 'right50',label: 'Right Half (50%)',      snap: 'right' },
        { id: '9:16',   label: 'Phone (9:16)',          w: 320, h: 560 },
        { id: '4:3',    label: 'Compact (4:3)',         w: 520, h: 390 },
        { id: '1:1',    label: 'Square (1:1)',          w: 420, h: 420 },
        { id: '16:9',   label: 'Widescreen (16:9)',     w: 680, h: 382 },
        { id: 'full',   label: 'Full Workspace (100%)', snap: 'top' }
      ];

      function applyWindowRatio(winId: string|null, preset: (typeof RATIO_PRESETS)[number]) {
        const win = windows.find(w => w.id === winId);
        if (!win) return;
        ratioMenu.classList.remove('open');
        if (preset.flip) { toggleWindowOrientation(winId); return; }
        if (preset.snap) {
          snapWindow(winId, preset.snap);
          showToast(`Ratio set to ${preset.label}`);
          return;
        }
        const b = getSafeBounds();
        const clamped = clampWindowRect({
          x: win.x,
          y: win.y,
          w: Math.min(preset.w ?? win.w, b.width),
          h: Math.min(preset.h ?? win.h, b.height)
        });
        win.x = clamped.x;
        win.y = clamped.y;
        win.w = clamped.w;
        win.h = clamped.h;
        win.maximized = false;
        animateWindowRect(win);
        focusWindow(winId);
        showToast(`Window resized to ${preset.label} (${win.w}×${win.h})`);
      }

      function openRatioMenu(anchorBtn: Element, winId: string|null) {
        const win = windows.find(w => w.id === winId);
        if (!win) return;
        const rect = anchorBtn.getBoundingClientRect();
        const bNow = getSafeBounds();
        const curPct = Math.round((win.h / bNow.height) * 100);
        ratioMenu.innerHTML = `
          <div class="ratio-menu-head">Align &amp; Ratio · ${win.w}×${win.h}</div>
          <div class="align-pad-grid" role="group" aria-label="Align window to any side or corner">
            <button class="align-pad-btn" data-align-pos="tl" title="Align Top-Left"><i data-lucide="arrow-up-left" style="width:12px;height:12px;"></i></button>
            <button class="align-pad-btn" data-align-pos="tc" title="Align Top"><i data-lucide="arrow-up" style="width:12px;height:12px;"></i></button>
            <button class="align-pad-btn" data-align-pos="tr" title="Align Top-Right"><i data-lucide="arrow-up-right" style="width:12px;height:12px;"></i></button>
            <button class="align-pad-btn" data-align-pos="ml" title="Align Left"><i data-lucide="arrow-left" style="width:12px;height:12px;"></i></button>
            <button class="align-pad-btn" data-align-pos="mc" title="Align Center"><i data-lucide="crosshair" style="width:12px;height:12px;"></i></button>
            <button class="align-pad-btn" data-align-pos="mr" title="Align Right"><i data-lucide="arrow-right" style="width:12px;height:12px;"></i></button>
            <button class="align-pad-btn" data-align-pos="bl" title="Align Bottom-Left"><i data-lucide="arrow-down-left" style="width:12px;height:12px;"></i></button>
            <button class="align-pad-btn" data-align-pos="bc" title="Align Bottom"><i data-lucide="arrow-down" style="width:12px;height:12px;"></i></button>
            <button class="align-pad-btn" data-align-pos="br" title="Align Bottom-Right"><i data-lucide="arrow-down-right" style="width:12px;height:12px;"></i></button>
          </div>
          ${RATIO_PRESETS.map(pr => `
            <button class="ctx-item" data-ratio-id="${pr.id}">
              <span>${escapeHtml(pr.label)}</span>
            </button>
          `).join('')}
          <div class="ratio-slider-box">
            <div class="ratio-slider-row">
              <span>Screen Height Scale</span>
              <strong id="ratioPctVal">${Math.min(100, Math.max(25, curPct))}%</strong>
            </div>
            <input id="ratioHeightSlider" class="ratio-range" type="range" min="25" max="100" step="5" value="${Math.min(100, Math.max(25, curPct))}" />
          </div>
        `;
        const hSlider = requiredQuery(ratioMenu, '#ratioHeightSlider', HTMLInputElement);
        const hVal = requiredQuery(ratioMenu, '#ratioPctVal', HTMLElement);
        if (hSlider) {
          hSlider.addEventListener('input', e => {
            e.stopPropagation();
            const pct = Number(hSlider.value);
            hVal.textContent = pct + '%';
            const b = getSafeBounds();
            win.h = Math.max(220, Math.round((b.height * pct) / 100));
            const clamped = clampWindowRect(win);
            win.x = clamped.x; win.y = clamped.y; win.w = clamped.w; win.h = clamped.h;
            win.maximized = false;
            syncWindowDOM(win);
          });
        }
        ratioMenu.style.left = Math.max(8, Math.min(rect.left - 120, window.innerWidth - 200)) + 'px';
        ratioMenu.style.top = Math.min(rect.bottom + 6, window.innerHeight - 250) + 'px';
        ratioMenu.classList.add('open');

        ratioMenu.querySelectorAll<HTMLElement>('[data-ratio-id]').forEach(btn => {
          btn.addEventListener('click', e => {
            e.stopPropagation();
            const pr = RATIO_PRESETS.find(x => x.id === btn.getAttribute('data-ratio-id'));
            if (pr) applyWindowRatio(winId, pr);
          });
        });
        ratioMenu.querySelectorAll<HTMLElement>('[data-align-pos]').forEach(btn => {
          btn.addEventListener('click', e => {
            e.stopPropagation();
            const pos = btn.getAttribute('data-align-pos');
            const b = getSafeBounds();
            const mapX: Record<string,number> = { l: b.left, c: Math.round(b.left + (b.width - win.w) / 2), r: b.right - win.w };
            const mapY: Record<string,number> = { t: b.top,  m: Math.round(b.top + (b.height - win.h) / 2), b: b.bottom - win.h };
            if (!pos || !/^[tmb][lcr]$/.test(pos)) return;
            win.y = mapY[pos[0]];
            win.x = mapX[pos[1]];
            win.maximized = false;
            win.fullscreen = false;
            const el = document.getElementById(win.id);
            if (el) el.classList.add('custom-sized');
            animateWindowRect(win);
            focusWindow(winId);
            ratioMenu.classList.remove('open');
          });
        });
        refreshIcons();
      }

      // Exit Orbit & Relaunch
      function exitVelaLauncher() {
        closeAllModals();
        clearSplitSession();
        toggleRightSideMenu(false);
        Object.keys(timerIntervals).forEach(k => { clearInterval(timerIntervals[k]); delete timerIntervals[k]; });
        [...windows].forEach(w => {
          const el = document.getElementById(w.id);
          if (el) el.remove();
        });
        windows = [];
        focusedWindowId = null;
        updateStageMeta();
        requiredId('exitScreen', HTMLElement).classList.add('open');
        refreshIcons();
      }

      function relaunchVelaLauncher() {
        requiredId('exitScreen', HTMLElement).classList.remove('open');
        const ws = state.workspaces.find(w => w.id === state.activeWorkspaceId) || state.workspaces[0];
        if (ws && ws.layout && ws.layout.length) {
          ws.layout.forEach(item => openApp(item.appId, { x: item.x, y: item.y, w: item.w, h: item.h }));
        }
        updateStageMeta();
        showToast('Orbit resumed');
      }

      requiredId('exitLauncherBtn', HTMLButtonElement).addEventListener('click', exitVelaLauncher);
      requiredId('rsmExitBtn', HTMLButtonElement).addEventListener('click', exitVelaLauncher);
      requiredId('relaunchVelaBtn', HTMLButtonElement).addEventListener('click', relaunchVelaLauncher);

      // Suggested web shortcuts; native installed apps are handled only by the OS bridge.
      const WEB_SHORTCUT_CATALOG = [
        { name: 'Instagram',  url: 'https://www.instagram.com',  icon: 'camera',         color: '#e1306c' },
        { name: 'TikTok',     url: 'https://www.tiktok.com',     icon: 'video',          color: '#111827' },
        { name: 'Messenger',  url: 'https://www.messenger.com',  icon: 'message-square', color: '#0084ff' },
        { name: 'Telegram',   url: 'https://web.telegram.org',   icon: 'send',           color: '#229ed9' },
        { name: 'Discord',    url: 'https://discord.com/app',    icon: 'headphones',     color: '#5865f2' },
        { name: 'Slack',      url: 'https://app.slack.com',      icon: 'hash',           color: '#4a154b' },
        { name: 'ChatGPT',    url: 'https://chatgpt.com',        icon: 'sparkles',       color: '#10a37f' },
        { name: 'Canva',      url: 'https://www.canva.com',      icon: 'palette',        color: '#00c4cc' },
        { name: 'Reddit',     url: 'https://www.reddit.com',     icon: 'globe',          color: '#ff4500' },
        { name: 'X',          url: 'https://x.com',              icon: 'at-sign',        color: '#18181b' },
        { name: 'Netflix',    url: 'https://www.netflix.com',    icon: 'film',           color: '#e50914' },
        { name: 'Zoom',       url: 'https://zoom.us',            icon: 'video',          color: '#2d8cff' }
      ];
      let selectedDeviceApps = new Set<number>();

      function openDeviceAppsModal() {
        toggleRightSideMenu(false);
        selectedDeviceApps = new Set<number>();
        renderDeviceAppsPicker();
        openModal('deviceAppsOverlay');
      }

      function renderDeviceAppsPicker() {
        const picker = requiredId('deviceAppsPicker', HTMLElement);
        const existingNames = new Set(state.apps.map(a => a.name.toLowerCase()));
        picker.innerHTML = WEB_SHORTCUT_CATALOG.map((app, idx) => {
          const already = existingNames.has(app.name.toLowerCase());
          const sel = selectedDeviceApps.has(idx);
          return `
            <button type="button" class="device-app-pick ${sel ? 'selected' : ''}" data-dev-idx="${idx}" ${already ? 'disabled style="opacity:0.5;cursor:default;"' : ''}>
              <span class="win-app-icon" style="background:${app.color};width:24px;height:24px;">
                <i data-lucide="${app.icon}" style="width:12px;height:12px;"></i>
              </span>
              <span style="flex:1;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(app.name)}</span>
              <span style="font-size:10px;color:var(--text-muted);">${already ? 'Added' : (sel ? '✓' : '+')}</span>
            </button>
          `;
        }).join('');

        picker.querySelectorAll<HTMLElement>('[data-dev-idx]').forEach(btn => {
          btn.addEventListener('click', () => {
            const idx = Number(btn.getAttribute('data-dev-idx'));
            if (selectedDeviceApps.has(idx)) selectedDeviceApps.delete(idx);
            else selectedDeviceApps.add(idx);
            renderDeviceAppsPicker();
          });
        });
        refreshIcons();
      }

      requiredId('rsmSyncDeviceBtn', HTMLButtonElement).addEventListener('click', openDeviceAppsModal);
      requiredId('closeDeviceAppsBtn', HTMLButtonElement).addEventListener('click', closeAllModals);
      requiredId('selectAllDeviceAppsBtn', HTMLButtonElement).addEventListener('click', () => {
        const existingNames = new Set(state.apps.map(a => a.name.toLowerCase()));
        WEB_SHORTCUT_CATALOG.forEach((a, idx) => {
          if (!existingNames.has(a.name.toLowerCase())) selectedDeviceApps.add(idx);
        });
        renderDeviceAppsPicker();
      });
      requiredId('confirmDeviceAppsBtn', HTMLButtonElement).addEventListener('click', () => {
        let added = 0;
        selectedDeviceApps.forEach(idx => {
          const item = WEB_SHORTCUT_CATALOG[idx];
          if (!item) return;
          if (state.apps.length < 300 && !state.apps.some(a => a.name.toLowerCase() === item.name.toLowerCase())) {
            state.apps.push({
              id: 'app-dev-' + Date.now() + '-' + idx,
              name: item.name,
              type: 'deeplink',
              url: item.url,
              icon: item.icon,
              color: item.color,
              pinned: false,
              favorite: false,
              defaultSize: { w: 460, h: 380 }
            });
            added++;
          }
        });
        saveState();
        closeAllModals();
        renderDock();
        renderRightSideMenu();
        toggleRightSideMenu(true);
        showToast(added ? `Added ${added} shortcut(s) to side menu` : 'Select at least one app to add');
      });

      requiredId('importDeviceJsonInput', HTMLInputElement).addEventListener('change', e => {
        const input = requiredId('importDeviceJsonInput', HTMLInputElement);
        const file = input.files?.[0];
        if (!file) return;
        if (file.size > 256000) { showToast('Import exceeds 256 KB'); return; }
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result || '[]'));
            if (!Array.isArray(parsed)) throw new Error('Expected JSON array');
            let count = 0;
            parsed.slice(0,300).forEach((entry, idx) => {
              if (!entry || typeof entry !== 'object') return;
              const name = String(entry.label || entry.name || '').trim();
              const url = typeof entry.url === 'string' ? entry.url.trim() : '';
              if (!url || state.apps.length >= 300) return;
              const check = sanitizeAndInspectTarget(url, 'deeplink');
              if (name && check.valid && !state.apps.some(a => a.name.toLowerCase() === name.toLowerCase())) {
                state.apps.push({
                  id: 'app-imp-' + Date.now() + '-' + idx,
                  name,
                  type: 'deeplink',
                  url: check.url,
                  icon: 'smartphone',
                  color: '#2563eb',
                  pinned: false,
                  favorite: false,
                  defaultSize: { w: 460, h: 380 }
                });
                count++;
              }
            });
            saveState();
            closeAllModals();
            renderRightSideMenu();
            toggleRightSideMenu(true);
            showToast(`Imported ${count} web shortcut(s) from JSON`);
          } catch {
            showToast('Invalid JSON file. Provide an array of web shortcuts with {name, url}.');
          }
        };
        reader.readAsText(file);
        input.value = '';
      });

      /* =========================================================
         13. MULTI-APP BATCH LAUNCH & DRAGGABLE 50/50 SPLIT ENGINE
         ========================================================= */
      let rsmMultiMode = false;
      let rsmSelectedIds = new Set<string>();
      let activeSplitSession: SplitSession|null = null; // { mode: 'vertical'|'horizontal', winIds: [idA, idB], ratio: 0.5 }
      function clearSplitSession() {
        activeSplitSession = null;
        document.querySelectorAll<HTMLElement>('.floating-window.split-pane').forEach(el => el.classList.remove('split-pane'));
        syncSplitModeButtons();
      }

      function applySplitSession() {
        if (!activeSplitSession) return;
        const [idA, idB] = activeSplitSession.winIds;
        const winA = windows.find(w => w.id === idA && !w.minimized);
        const winB = windows.find(w => w.id === idB && !w.minimized);
        if (!winA || !winB) {
          clearSplitSession();
          return;
        }
        const b = getSafeBounds();
        const gap = 10;
        const r = Math.min(0.8, Math.max(0.2, activeSplitSession.ratio));
        activeSplitSession.ratio = r;
        const pctA = Math.round(r * 100);
        const pctB = 100 - pctA;

        if (activeSplitSession.mode === 'vertical') {
          const availH = b.height - gap;
          const hA = Math.round(availH * r);
          const hB = availH - hA;
          winA.x = b.left; winA.y = b.top; winA.w = b.width; winA.h = hA; winA.maximized = false;
          winB.x = b.left; winB.y = b.top + hA + gap; winB.w = b.width; winB.h = hB; winB.maximized = false;


        } else {
          const availW = b.width - gap;
          const wA = Math.round(availW * r);
          const wB = availW - wA;
          winA.x = b.left; winA.y = b.top; winA.w = wA; winA.h = b.height; winA.maximized = false;
          winB.x = b.left + wA + gap; winB.y = b.top; winB.w = wB; winB.h = b.height; winB.maximized = false;


        }

        syncSplitModeButtons();
        [winA, winB].forEach(w => {
          const el = document.getElementById(w.id);
          if (el) el.classList.add('split-pane');
          syncWindowDOM(w);
        });
      }



      function syncSplitModeButtons() {
        const vBtn = requiredId('splitVerticalBtn', HTMLButtonElement);
        const hBtn = requiredId('splitHorizontalBtn', HTMLButtonElement);
        if (vBtn) vBtn.classList.toggle('active', !!(activeSplitSession && activeSplitSession.mode === 'vertical'));
        if (hBtn) hBtn.classList.toggle('active', !!(activeSplitSession && activeSplitSession.mode === 'horizontal'));
      }

      function arrangeOpenWindowsVertical50() {
        const openWins = windows.filter(w => !w.minimized);
        if (!openWins.length) {
          showToast('Open an app first');
          return;
        }
        if (openWins.length === 1) {
          const w = openWins[0];
          const b = getSafeBounds();
          const clamped = clampWindowRect({ x: b.left + (b.width - 360) / 2, y: b.top, w: Math.min(360, b.width), h: b.height });
          w.x = clamped.x; w.y = clamped.y; w.w = clamped.w; w.h = clamped.h; w.maximized = false;
          animateWindowRect(w);
          syncSplitModeButtons();
          showToast('Portrait view');
          return;
        }
        if (openWins.length === 2) {
          activeSplitSession = { mode: 'vertical', winIds: [openWins[0].id, openWins[1].id], ratio: 0.5 };
          applySplitSession();
          syncSplitModeButtons();
          showToast('Portrait stacked view');
          return;
        }
        // 3+ apps stacked vertically equally
        clearSplitSession();
        const b = getSafeBounds();
        const gap = 10;
        const rowH = Math.max(180, Math.floor((b.height - gap * (openWins.length - 1)) / openWins.length));
        openWins.forEach((w, i) => {
          w.x = b.left;
          w.y = b.top + i * (rowH + gap);
          w.w = b.width;
          w.h = rowH;
          w.maximized = false;
          const el = document.getElementById(w.id);
          if (el) el.classList.add('split-pane');
          animateWindowRect(w);
        });
        showToast(`Stacked ${openWins.length} apps vertically`);
      }

      function launchMultipleApps(appIds: Iterable<string>, layoutMode: string) {
        const ids = [...appIds];
        if (!ids.length) {
          showToast('Select apps first to launch together');
          return;
        }
        clearSplitSession();
        const launchedWinIds: string[] = [];
        ids.forEach(appId => {
          openApp(appId);
          const w = windows.find(x => x.appId === appId);
          if (w) {
            w.minimized = false;
            launchedWinIds.push(w.id);
          }
        });

        const b = getSafeBounds();
        const gap = 12;

        if (layoutMode === 'vertical') {
          if (launchedWinIds.length === 2) {
            activeSplitSession = { mode: 'vertical', winIds: [launchedWinIds[0], launchedWinIds[1]], ratio: 0.5 };
            applySplitSession();
          } else {
            const rowH = Math.max(180, Math.floor((b.height - gap * (launchedWinIds.length - 1)) / launchedWinIds.length));
            launchedWinIds.forEach((wid, i) => {
              const w = windows.find(x => x.id === wid);
              if (!w) return;
              w.x = b.left; w.y = b.top + i * (rowH + gap); w.w = b.width; w.h = rowH; w.maximized = false;
              const el = document.getElementById(w.id);
              if (el) el.classList.add('split-pane');
              animateWindowRect(w);
            });
          }
        } else if (layoutMode === 'horizontal') {
          if (launchedWinIds.length === 2) {
            activeSplitSession = { mode: 'horizontal', winIds: [launchedWinIds[0], launchedWinIds[1]], ratio: 0.5 };
            applySplitSession();
          } else {
            const colW = Math.max(240, Math.floor((b.width - gap * (launchedWinIds.length - 1)) / launchedWinIds.length));
            launchedWinIds.forEach((wid, i) => {
              const w = windows.find(x => x.id === wid);
              if (!w) return;
              w.x = b.left + i * (colW + gap); w.y = b.top; w.w = colW; w.h = b.height; w.maximized = false;
              animateWindowRect(w);
            });
          }
        } else {
          // Responsive Grid for 2, 3, 4+ apps
          const cols = launchedWinIds.length <= 2 ? launchedWinIds.length : 2;
          const rows = Math.ceil(launchedWinIds.length / cols);
          const cellW = Math.floor((b.width - gap * (cols - 1)) / cols);
          const cellH = Math.floor((b.height - gap * (rows - 1)) / rows);
          launchedWinIds.forEach((wid, idx) => {
            const w = windows.find(x => x.id === wid);
            if (!w) return;
            const c = idx % cols;
            const r = Math.floor(idx / cols);
            w.x = b.left + c * (cellW + gap);
            w.y = b.top + r * (cellH + gap);
            w.w = cellW;
            w.h = cellH;
            w.maximized = false;
            animateWindowRect(w);
          });
        }

        rsmSelectedIds.clear();
        rsmMultiMode = false;
        updateMultiBarUI();
        toggleRightSideMenu(false);
        showToast(`Launched ${launchedWinIds.length} apps together`);
      }

      function updateMultiBarUI() {
        const bar = requiredId('rsmMultiBar', HTMLElement);
        const btn = requiredId('rsmMultiModeBtn', HTMLButtonElement);
        const countEl = requiredId('rsmMultiCount', HTMLElement);
        btn.classList.toggle('active', rsmMultiMode);
        bar.classList.toggle('visible', rsmMultiMode || rsmSelectedIds.size > 0);
        countEl.textContent = `${rsmSelectedIds.size} selected`;
      }

      function arrangeOpenWindowsSideBySide() {
        const openWins = windows.filter(w => !w.minimized);
        if (!openWins.length) {
          showToast('Open an app first');
          return;
        }
        if (openWins.length === 1) {
          const w = openWins[0];
          const b = getSafeBounds();
          const clamped = clampWindowRect({ x: b.left + (b.width - 660) / 2, y: b.top + 20, w: Math.min(660, b.width), h: Math.min(420, b.height) });
          w.x = clamped.x; w.y = clamped.y; w.w = clamped.w; w.h = clamped.h; w.maximized = false;
          animateWindowRect(w);
          syncSplitModeButtons();
          showToast('Landscape view');
          return;
        }
        if (openWins.length === 2) {
          activeSplitSession = { mode: 'horizontal', winIds: [openWins[0].id, openWins[1].id], ratio: 0.5 };
          applySplitSession();
          syncSplitModeButtons();
          showToast('Side-by-side view');
          return;
        }
        clearSplitSession();
        const b = getSafeBounds();
        const gap = 10;
        const colW = Math.max(240, Math.floor((b.width - gap * (openWins.length - 1)) / openWins.length));
        openWins.forEach((w, i) => {
          w.x = b.left + i * (colW + gap);
          w.y = b.top;
          w.w = colW;
          w.h = b.height;
          w.maximized = false;
          animateWindowRect(w);
        });
        syncSplitModeButtons();
        showToast(`Side-by-side (${openWins.length} apps)`);
      }

      requiredId('splitVerticalBtn', HTMLButtonElement).addEventListener('click', arrangeOpenWindowsVertical50);
      requiredId('splitHorizontalBtn', HTMLButtonElement).addEventListener('click', arrangeOpenWindowsSideBySide);
      requiredId('rsmMultiModeBtn', HTMLButtonElement).addEventListener('click', () => {
        rsmMultiMode = !rsmMultiMode;
        if (!rsmMultiMode) rsmSelectedIds.clear();
        updateMultiBarUI();
        renderRightSideMenu();
      });
      requiredId('rsmClearMultiBtn', HTMLButtonElement).addEventListener('click', () => {
        rsmSelectedIds.clear();
        updateMultiBarUI();
        renderRightSideMenu();
      });
      requiredId('launchMultiVerticalBtn', HTMLButtonElement).addEventListener('click', () => launchMultipleApps(rsmSelectedIds, 'vertical'));
      requiredId('launchMultiHorizBtn', HTMLButtonElement).addEventListener('click', () => launchMultipleApps(rsmSelectedIds, 'horizontal'));
      requiredId('launchMultiGridBtn', HTMLButtonElement).addEventListener('click', () => launchMultipleApps(rsmSelectedIds, 'grid'));

      // Re-apply split layout cleanly on viewport resize
      window.addEventListener('resize', () => {
        if (activeSplitSession) applySplitSession();
      });

      /* =========================================================
         14. PORTRAIT ↔ LANDSCAPE ORIENTATION SWITCHING
         ========================================================= */
      function toggleWindowOrientation(winId: string|null) {
        if (winId === null) return;
        const win = windows.find(w => w.id === winId);
        if (!win) return;
        const b = getSafeBounds();
        const isPortrait = win.h > win.w;
        let nextW, nextH;

        if (Math.abs(win.w - win.h) < 40) {
          // Square window: switch cleanly into Landscape (16:10) or Portrait (9:16)
          nextW = isPortrait ? Math.min(620, b.width) : Math.min(340, b.width);
          nextH = isPortrait ? Math.min(380, b.height) : Math.min(540, b.height);
        } else {
          // Swap width & height directly
          nextW = win.h;
          nextH = win.w;
        }

        // Keep window centered around its previous midpoint
        const cx = win.x + win.w / 2;
        const cy = win.y + win.h / 2;
        const clamped = clampWindowRect({
          x: cx - nextW / 2,
          y: cy - nextH / 2,
          w: nextW,
          h: nextH
        });

        win.x = clamped.x;
        win.y = clamped.y;
        win.w = clamped.w;
        win.h = clamped.h;
        win.maximized = false;
        if (activeSplitSession && activeSplitSession.winIds.includes(winId)) {
          clearSplitSession();
        }
        animateWindowRect(win);
        focusWindow(winId);
        const nowMode = win.w >= win.h ? 'Landscape' : 'Portrait';
        showToast(`Switched to ${nowMode} (${win.w}×${win.h})`);
      }

      function flipActiveOrientation() {
        if (activeSplitSession) {
          activeSplitSession.mode = activeSplitSession.mode === 'vertical' ? 'horizontal' : 'vertical';
          applySplitSession();
          showToast(activeSplitSession.mode === 'horizontal' ? 'Split switched to Landscape' : 'Split switched to Portrait');
          return;
        }
        if (focusedWindowId) {
          toggleWindowOrientation(focusedWindowId);
          return;
        }
        const openWin = windows.find(w => !w.minimized);
        if (openWin) {
          toggleWindowOrientation(openWin.id);
        } else {
          showToast('Open an app to switch orientation');
        }
      }

      requiredId('flipOrientationBtn', HTMLButtonElement).addEventListener('click', flipActiveOrientation);
      document.addEventListener('keydown', e => {
        if (e.altKey && e.key.toLowerCase() === 'r') {
          e.preventDefault();
          flipActiveOrientation();
        }
      });

      /* =========================================================
         15. ORBIT PERMISSIONS & DEVICE SETTINGS OVERRIDE ENGINE
         ========================================================= */
      function syncPermissionsUI() {
        const perm = state.permissions || { overlayOverride: true, appAccessGranted: true };
        const overlayBtn = requiredId('toggleOverlayPermBtn', HTMLButtonElement);
        const appsBtn = requiredId('toggleAppsPermBtn', HTMLButtonElement);
        const overlayCard = requiredId('permOverlayCard', HTMLElement);
        const appsCard = requiredId('permAppsCard', HTMLElement);
        const banner = requiredId('permStatusBanner', HTMLElement);
        const statusDot = requiredId('orbitStatusDot', HTMLElement);

        if (overlayBtn) {
          overlayBtn.classList.toggle('on', !!perm.overlayOverride);
          overlayBtn.setAttribute('aria-checked', String(!!perm.overlayOverride));
        }
        if (appsBtn) {
          appsBtn.classList.toggle('on', !!perm.appAccessGranted);
          appsBtn.setAttribute('aria-checked', String(!!perm.appAccessGranted));
        }
        if (overlayCard) overlayCard.classList.toggle('granted', !!perm.overlayOverride);
        if (appsCard) appsCard.classList.toggle('granted', !!perm.appAccessGranted);
        if (statusDot) {
          statusDot.style.background = perm.overlayOverride ? '#10b981' : '#f59e0b';
          statusDot.title = perm.overlayOverride ? 'In-browser side menu: ON' : 'In-browser side menu: OFF';
        }

        // Enforce Device Settings Override on the right-side floating edge menu
        if (!perm.overlayOverride) {
          toggleRightSideMenu(false);
          rightEdgeHandle.style.display = 'none';
        } else {
          rightEdgeHandle.style.display = 'flex';
        }

        if (banner) {
          if (perm.overlayOverride && perm.appAccessGranted) {
            banner.innerHTML = `<strong style="color:#10b981;">Workspace active:</strong> Web side menu and optional shortcut catalog are enabled. No device access is granted.`;
          } else if (!perm.overlayOverride) {
            banner.innerHTML = `<strong style="color:#f59e0b;">Side menu off:</strong> Enable the in-browser side menu above.`;
          } else {
            banner.innerHTML = `<strong style="color:#f59e0b;">Catalog off:</strong> Enable the shortcut catalog above to show saved apps.`;
          }
        }
        saveState();
      }

      function renderRightSideMenuPermissionGate() {
        const perm = state.permissions || { overlayOverride: true, appAccessGranted: true };
        if (!perm.appAccessGranted) {
          rsmAppCount.textContent = '0';
          rsmAppList.innerHTML = `
            <div style="padding:20px 14px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px;">
              <i data-lucide="shield-alert" style="width:26px;height:26px;color:#f59e0b;"></i>
              <div style="font-size:13px;font-weight:600;">Shortcut catalog disabled</div>
              <p style="font-size:11.5px;color:var(--text-secondary);line-height:1.5;">
                Enable the local shortcut catalog. Web browsers cannot enumerate installed native apps.
              </p>
              <button id="rsmGrantPermInlineBtn" class="pill-action primary" style="font-size:12px;">Enable catalog</button>
            </div>
          `;
          const btn = document.getElementById('rsmGrantPermInlineBtn');
          if (btn) {
            btn.addEventListener('click', () => {
              state.permissions.appAccessGranted = true;
              syncPermissionsUI();
              renderRightSideMenu();
              showToast('Shortcut catalog enabled');
            });
          }
          refreshIcons();
          return true;
        }
        return false;
      }

      requiredId('openPermissionsBtn', HTMLButtonElement).addEventListener('click', () => {
        syncPermissionsUI();
        openModal('permissionsOverlay');
      });
      requiredId('brandBtn', HTMLButtonElement).addEventListener('click', () => {
        syncPermissionsUI();
        openModal('permissionsOverlay');
      });
      requiredId('closePermissionsBtn', HTMLButtonElement).addEventListener('click', closeAllModals);

      requiredId('toggleOverlayPermBtn', HTMLButtonElement).addEventListener('click', () => {
        state.permissions.overlayOverride = !state.permissions.overlayOverride;
        syncPermissionsUI();
        showToast(state.permissions.overlayOverride ? 'Side menu enabled' : 'Side menu disabled');
      });

      requiredId('toggleAppsPermBtn', HTMLButtonElement).addEventListener('click', () => {
        state.permissions.appAccessGranted = !state.permissions.appAccessGranted;
        syncPermissionsUI();
        renderRightSideMenu();
        showToast(state.permissions.appAccessGranted ? 'Shortcut catalog enabled' : 'Shortcut catalog disabled');
      });

      requiredId('grantAllPermsBtn', HTMLButtonElement).addEventListener('click', () => {
        state.permissions.overlayOverride = true;
        state.permissions.appAccessGranted = true;
        state.permissions.setupSeen = true;
        syncPermissionsUI();
        closeAllModals();
        renderRightSideMenu();
        toggleRightSideMenu(true);
        showToast('Orbit enabled & apps ready for multitasking');
      });

      // Initialize Workspace
      applySettings();
      renderWorkspaces();
      renderDock();

      // Open initial active workspace layout cleanly
      const initWs = state.workspaces.find(w => w.id === state.activeWorkspaceId) || state.workspaces[0];
      if (initWs && initWs.layout && initWs.layout.length) {
        initWs.layout.forEach(item => {
          openApp(item.appId, { x: item.x, y: item.y, w: item.w, h: item.h });
        });
      } else {
        updateStageMeta();
      }
      if (window.innerWidth >= 900) toggleRightSideMenu(true);
      syncPermissionsUI();
      refreshIcons();
      window.addEventListener('load', refreshIcons);
    })();

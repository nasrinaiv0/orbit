"""Real browser smoke, viewport and interaction checks; capture only successful renders."""
from pathlib import Path
from contextlib import contextmanager
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
import os
import json
import time
from playwright.sync_api import sync_playwright, expect
ROOT = Path(__file__).resolve().parents[1]
ARTIFACTS = ROOT / 'artifacts/browser'
ARTIFACTS.mkdir(parents=True, exist_ok=True)
@contextmanager
def server():
    http = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT / 'dist')))
    thread = Thread(target=http.serve_forever, daemon=True); thread.start()
    try: yield f'http://127.0.0.1:{http.server_port}/apps/web/index.html'
    finally: http.shutdown(); http.server_close(); thread.join()
with server() as url, sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.environ.get('ORBIT_CHROMIUM') or None)
    try:
        for label, width, height, touch in [('desktop',1440,900,False),('phone',390,844,True),('tablet',768,1024,True)]:
            context = browser.new_context(viewport={'width':width,'height':height}, has_touch=touch, reduced_motion='reduce')
            page = context.new_page(); errors=[]
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(url.split('/apps/')[0] + '/') else route.abort())
            page.goto(url, wait_until='domcontentloaded')
            expect(page.locator('#workspaceTabs .ws-pill')).to_have_count(3, timeout=15000)
            expect(page.locator('.floating-window:not(.minimized)')).to_have_count(2)
            assert not errors, errors
            expect(page.locator('#nativeQuickAppsBtn')).to_be_hidden()
            expect(page.locator('#nativeSideAppsBtn')).to_be_hidden()
            page.screenshot(path=str(ARTIFACTS / f'{label}-workspace.png'), animations='disabled')
            if label == 'phone':
                search_box = page.locator('#openSearchBtn').bounding_box()
                assert search_box and search_box['x'] >= 0 and search_box['x'] + search_box['width'] <= width, 'Primary search clipped on mobile'
            page.locator('#openSearchBtn').click()
            expect(page.locator('#searchInput')).to_be_visible()
            page.locator('#searchInput').fill('Notes')
            page.screenshot(path=str(ARTIFACTS / f'{label}-search.png'), animations='disabled')
            page.keyboard.press('Escape')
            expect(page.locator('#searchOverlay')).not_to_have_class('overlay-backdrop open')
            assert page.locator('body').bounding_box()['width'] <= width + 1
            # Exercise typed DOM boundaries beyond the two initial windows.
            if label == 'desktop':
                for title, app_id, selector in [('Tasks','app-tasks','.task-form'), ('Focus','app-timer','.timer-digits'), ('Browser','app-browser','.browser-url-input')]:
                    page.locator('#openSearchBtn').click()
                    page.locator('#searchInput').fill(title)
                    page.locator(f'[data-s-app="{app_id}"]').click()
                    expect(page.locator(selector)).to_be_visible()
                notes = page.locator('.floating-window[aria-label="Notes window"]')
                page.locator('[data-dock-app="app-notes"]').click() if 'focused' not in (notes.get_attribute('class') or '').split() else None
                header = notes.locator('.win-title-group')
                box = header.bounding_box()
                before = notes.bounding_box()
                assert box and before
                cdp = context.new_cdp_session(page)
                cdp.send('Performance.enable')
                def metrics(): return {entry['name']: entry['value'] for entry in cdp.send('Performance.getMetrics')['metrics']}
                baseline = metrics()
                started = time.perf_counter()
                page.mouse.move(box['x']+30,box['y']+12)
                page.mouse.down(); page.mouse.move(box['x']+90,box['y']+62,steps=15); page.mouse.up()
                after = notes.bounding_box()
                end = metrics()
                (ARTIFACTS / 'desktop-gesture-metrics.json').write_text(json.dumps({
                    'method': 'Chromium CDP Performance.getMetrics over actual 15-step pointer drag; not display FPS',
                    'elapsed_ms': (time.perf_counter() - started) * 1000,
                    'input_steps': 15,
                    'layout_count_delta': end['LayoutCount'] - baseline['LayoutCount'],
                    'task_duration_ms_delta': (end['TaskDuration'] - baseline['TaskDuration']) * 1000,
                    'js_heap_used_bytes_before': baseline['JSHeapUsedSize'],
                    'js_heap_used_bytes_after': end['JSHeapUsedSize'],
                    'viewport': [width, height]
                }, indent=2) + '\n')
                cdp.detach()
                assert after and (abs(after['x']-before['x'])>10 or abs(after['y']-before['y'])>10), 'Drag failed to move real window'
                page.screenshot(path=str(ARTIFACTS / 'desktop-drag.png'), animations='disabled')
            assert not errors, errors
            context.close()
            print(f'{label}: rendered workspace and search passed')
    finally: browser.close()

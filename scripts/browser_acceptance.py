"""Real browser smoke, viewport and interaction checks; capture only successful renders."""
from pathlib import Path
from contextlib import contextmanager
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
import os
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
            page.locator('#openSearchBtn').click()
            expect(page.locator('#searchInput')).to_be_visible()
            page.locator('#searchInput').fill('Notes')
            page.screenshot(path=str(ARTIFACTS / f'{label}-search.png'), animations='disabled')
            page.keyboard.press('Escape')
            expect(page.locator('#searchOverlay')).not_to_have_class('overlay-backdrop open')
            assert page.locator('body').bounding_box()['width'] <= width + 1
            assert not errors, errors
            context.close()
            print(f'{label}: rendered workspace and search passed')
    finally: browser.close()

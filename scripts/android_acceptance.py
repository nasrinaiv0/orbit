"""Verify real Android emulator UI and save evidence; fail if the workspace is blank."""
from pathlib import Path
import subprocess
import time
import xml.etree.ElementTree as ET
ROOT = Path(__file__).resolve().parents[1]
ARTIFACTS = ROOT / 'artifacts/android'; ARTIFACTS.mkdir(parents=True, exist_ok=True)
def adb(*args): return subprocess.check_output(['adb', *args], timeout=60)
import re
import sys

def capture_failure():
    # Diagnostic evidence is never treated as a passing screenshot.
    commands = {'failure-screen.png': ('exec-out','screencap','-p'),
                'failure-logcat.txt': ('logcat','-d','-t','1500'),
                'failure-activities.txt': ('shell','dumpsys','activity','activities'),
                'failure-windows.txt': ('shell','dumpsys','window','windows')}
    for name, args in commands.items():
        try: (ARTIFACTS / name).write_bytes(adb(*args))
        except (subprocess.SubprocessError, OSError): pass

original_hook = sys.excepthook
def failure_hook(kind, value, traceback):
    capture_failure()
    original_hook(kind, value, traceback)
sys.excepthook = failure_hook

def dump():
    # Delete stale results. UIAutomator may report success but return no XML on a cold boot.
    try:
        adb('shell','rm','-f','/sdcard/orbit-ui.xml')
        adb('shell','uiautomator','dump','/sdcard/orbit-ui.xml')
        raw = adb('shell','cat','/sdcard/orbit-ui.xml')
        root = ET.fromstring(raw)
        if root.tag == 'hierarchy' and root.find('node') is not None:
            return root, raw
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired, ET.ParseError) as error:
        print(f'Transient UI dump unavailable: {type(error).__name__}', flush=True)
    return None, b''

def find(predicate, attempts=12):
    for _ in range(attempts):
        tree, _ = dump()
        if tree is not None:
            for node in tree.iter('node'):
                if predicate(node.attrib): return node.attrib
        time.sleep(2)
    raise AssertionError('Expected real device UI element missing after bounded retries')

adb('install', '-r', str(ROOT / 'apps/android/app/build/outputs/apk/debug/app-debug.apk'))
adb('shell', 'am', 'start', '-W', '-n', 'com.orbit.launcher/.MainActivity')
for _ in range(15):
    time.sleep(3)
    tree, xml = dump()
    if tree is None: continue
    labels = [x.attrib.get('text','') + ' ' + x.attrib.get('content-desc','') for x in tree.iter('node')]
    if any('Focus' in value for value in labels) and any('Universal Search' in value for value in labels):
        (ARTIFACTS / 'workspace.xml').write_bytes(xml)
        (ARTIFACTS / 'workspace.png').write_bytes(adb('exec-out', 'screencap', '-p'))
        print('Android workspace rendered and accessible'); break
else:
    raise AssertionError('Android runtime initialization/accessibility gate failed')

# The actual system app must appear and survive Orbit restart as a pin.

def tap(predicate):
    attr = find(predicate)
    x1,y1,x2,y2 = map(int, re.findall(r'\d+', attr['bounds']))
    adb('shell','input','tap',str((x1+x2)//2),str((y1+y2)//2))
    time.sleep(1)

def name(value):
    return lambda attr: attr.get('text') == value or attr.get('content-desc') == value

def open_catalog():
    tap(name('Installed apps'))
    find(name('Search installed apps'))
    # Search by package identity, independent of translated app names.
    tap(name('Search installed apps'))
    adb('shell','input','text','com.android.settings')
    adb('shell','input','keyevent','4')
    find(lambda a: a.get('content-desc','').startswith('Open ') and '(com.android.settings)' in a.get('content-desc',''))

open_catalog()
(ARTIFACTS / 'installed-catalog.png').write_bytes(adb('exec-out','screencap','-p'))
tap(lambda a: a.get('content-desc','').startswith('Pin ') and '(com.android.settings)' in a.get('content-desc',''))
find(lambda a: a.get('content-desc','').startswith('Remove ') and '(com.android.settings)' in a.get('content-desc',''))
adb('shell','am','force-stop','com.orbit.launcher')
adb('shell','am','start','-W','-n','com.orbit.launcher/.MainActivity')
open_catalog()
find(lambda a: a.get('content-desc','').startswith('Remove ') and '(com.android.settings)' in a.get('content-desc',''))
(ARTIFACTS / 'pinned-after-restart.png').write_bytes(adb('exec-out','screencap','-p'))
tap(lambda a: a.get('content-desc','').startswith('Open ') and '(com.android.settings)' in a.get('content-desc',''))
for _ in range(12):
    foreground = adb('shell','dumpsys','activity','activities').decode(errors='replace')
    if any('com.android.settings/' in line for line in foreground.splitlines() if 'mResumedActivity' in line or 'topResumedActivity' in line):
        (ARTIFACTS / 'real-settings-launched.png').write_bytes(adb('exec-out','screencap','-p'))
        print('Real Android Settings launched; pin persisted across process restart'); break
    time.sleep(2)
else:
    raise AssertionError('Native Settings was not the resumed app')
# Explicit emulator-only permission setup. Never grant permission in production code.
def window_present(title):
    return title in adb('shell','dumpsys','window','windows').decode(errors='replace')
def wait_for(predicate, description):
    for _ in range(15):
        if predicate(): return
        time.sleep(1)
    raise AssertionError(description)
adb('shell','am','start','-W','-n','com.orbit.launcher/.MainActivity')
open_catalog()
adb('shell','appops','set','com.orbit.launcher','SYSTEM_ALERT_WINDOW','ignore')
tap(name('Floating edge'))
tap(name('Enable floating edge'))
time.sleep(2)
assert not window_present('OrbitEdgeHandle'), 'Overlay appeared without consent'
# Return to the workspace before a second explicit enable. Grant only on test emulator.
adb('shell','am','start','-W','-n','com.orbit.launcher/.MainActivity')
adb('shell','appops','set','com.orbit.launcher','SYSTEM_ALERT_WINDOW','allow')
adb('shell','pm','grant','com.orbit.launcher','android.permission.POST_NOTIFICATIONS')
open_catalog()
tap(name('Floating edge'))
tap(name('Enable floating edge'))
wait_for(lambda: window_present('OrbitEdgeHandle'), 'User-enabled edge handle missing')
adb('shell','input','keyevent','KEYCODE_HOME')
wait_for(lambda: window_present('OrbitEdgeHandle'), 'Edge handle not visible after Home')
(ARTIFACTS/'edge-handle-over-home.png').write_bytes(adb('exec-out','screencap','-p'))
# Non-focusable handle is not guaranteed to be exposed in the active accessibility tree.
# Window-manager geometry is the source of coordinates; never fake the overlay.
windows=adb('shell','dumpsys','window','windows').decode(errors='replace')
block=next((b for b in re.split(r'\n  Window #',windows) if 'OrbitEdgeHandle' in b), '')
frame=re.search(r'mFrame=\[(\d+),(\d+)\]\[(\d+),(\d+)\]',block) or re.search(r'\bframe=\[(\d+),(\d+)\]\[(\d+),(\d+)\]',block)
if frame:
    x1,y1,x2,y2=map(int,frame.groups()); adb('shell','input','tap',str((x1+x2)//2),str((y1+y2)//2))
else:
    # Default centered right-edge handle; emulator remains portrait and no drag occurred.
    size=re.findall(r'(\d+)x(\d+)',adb('shell','wm','size').decode())[-1]
    width,height=map(int,size); adb('shell','input','tap',str(width-20),str(height//2))
wait_for(lambda: window_present('OrbitEdgePanel'), 'Edge panel did not open')
(ARTIFACTS/'edge-pinned-apps.png').write_bytes(adb('exec-out','screencap','-p'))
tap(lambda a: a.get('content-desc','').startswith('Launch pinned ') and '(com.android.settings)' in a.get('content-desc',''))
wait_for(lambda: any('com.android.settings/' in line for line in adb('shell','dumpsys','activity','activities').decode(errors='replace').splitlines() if 'mResumedActivity' in line or 'topResumedActivity' in line), 'Edge did not launch real Settings')
(ARTIFACTS/'edge-real-settings.png').write_bytes(adb('exec-out','screencap','-p'))
adb('shell','appops','set','com.orbit.launcher','SYSTEM_ALERT_WINDOW','ignore')
wait_for(lambda: not window_present('OrbitEdgeHandle') and not window_present('OrbitEdgePanel'), 'Revoked overlay remains visible')
print('Overlay consent, pinned real app launch and revocation passed')
adb('shell','am','start','-W','-n','com.orbit.launcher/.MainActivity')
open_catalog()
tap(lambda a: a.get('content-desc','').startswith('Remove ') and '(com.android.settings)' in a.get('content-desc',''))
find(lambda a: a.get('content-desc','').startswith('Pin ') and '(com.android.settings)' in a.get('content-desc',''))
print('Native pin removal passed')

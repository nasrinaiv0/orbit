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
import json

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
    if tree is not None:
        (ARTIFACTS/'failure-ui.xml').write_bytes(ET.tostring(tree, encoding='utf-8'))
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
    return lambda attr: any(attr.get(key, '').strip().casefold() == value.casefold() for key in ('text', 'content-desc'))

def resumed_package(package):
    activities = adb('shell','dumpsys','activity','activities').decode(errors='replace')
    return any(f'{package}/' in line for line in activities.splitlines()
               if 'topResumedActivity' in line or 'mResumedActivity' in line)

def return_to_workspace(from_permission=False):
    # Settings may be above Orbit in the very same task. A normal launcher
    # start can merely bring that task forward without resuming MainActivity.
    if from_permission:
        assert resumed_package('com.android.settings'), 'Expected Android overlay permission activity'
        adb('shell','input','keyevent','KEYCODE_BACK')
    for _ in range(3):
        if resumed_package('com.orbit.launcher'): break
        adb('shell','am','start','-W','-f','0x14000000','-n','com.orbit.launcher/.MainActivity')
        time.sleep(2)
    assert resumed_package('com.orbit.launcher'), 'Orbit did not resume after native handoff'
    find(name('Installed apps'))

def open_catalog():
    assert resumed_package('com.orbit.launcher'), 'Catalog requires Orbit in foreground'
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
def window_block(title):
    windows = adb('shell','dumpsys','window','windows').decode(errors='replace')
    return next((b for b in re.split(r'\n  Window #',windows) if b.splitlines() and title in b.splitlines()[0]), '')
def window_present(title):
    return bool(window_block(title))
def window_frame(title):
    match = re.search(r'(?:mFrame|\bframe)=\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]', window_block(title))
    return tuple(map(int, match.groups())) if match else None
def snapshot_metrics(stage):
    # Raw platform counters from an emulator, not physical battery/power measurements.
    for key, args in {'meminfo': ('shell','dumpsys','meminfo','com.orbit.launcher'),
                      'gfxinfo': ('shell','dumpsys','gfxinfo','com.orbit.launcher','framestats'),
                      'batterystats': ('shell','dumpsys','batterystats','com.orbit.launcher')}.items():
        (ARTIFACTS / f'{stage}-{key}.txt').write_bytes(adb(*args))
def wait_for(predicate, description):
    for _ in range(15):
        if predicate(): return
        time.sleep(1)
    raise AssertionError(description)
return_to_workspace()
open_catalog()
adb('shell','appops','set','com.orbit.launcher','SYSTEM_ALERT_WINDOW','ignore')
tap(name('Floating edge'))
tap(name('Enable floating edge'))
wait_for(lambda: resumed_package('com.android.settings'), 'System overlay permission screen not opened')
assert not window_present('OrbitEdgeHandle') and not window_present('OrbitEdgePanel'), 'Overlay appeared without consent'
(ARTIFACTS/'overlay-permission-denied.png').write_bytes(adb('exec-out','screencap','-p'))
# Explicitly leave Settings and verify Orbit resumed before granting test consent.
return_to_workspace(from_permission=True)
adb('shell','appops','set','com.orbit.launcher','SYSTEM_ALERT_WINDOW','allow')
snapshot_metrics('before-edge')
adb('shell','pm','grant','com.orbit.launcher','android.permission.POST_NOTIFICATIONS')
open_catalog()
tap(name('Floating edge'))
tap(name('Enable floating edge'))
wait_for(lambda: window_present('OrbitEdgeHandle'), 'User-enabled edge handle missing')
adb('shell','input','keyevent','KEYCODE_HOME')
wait_for(lambda: window_present('OrbitEdgeHandle'), 'Edge handle not visible after Home')
(ARTIFACTS/'edge-handle-over-home.png').write_bytes(adb('exec-out','screencap','-p'))
# Reset only graphics statistics, not device state or global battery counters.
adb('shell','dumpsys','gfxinfo','com.orbit.launcher','reset')
snapshot_metrics('edge-drag-baseline')
# Use actual WindowManager bounds, not guessed coordinates. Verify drag changes the real handle position.
wait_for(lambda: window_frame('OrbitEdgeHandle') is not None, 'Handle has no measurable frame')
start_frame = window_frame('OrbitEdgeHandle')
assert start_frame is not None
x1,y1,x2,y2 = start_frame
x,y = (x1+x2)//2,(y1+y2)//2
started = time.perf_counter()
adb('shell','input','swipe',str(x),str(y),str(x),str(y+64),'350')
wait_for(lambda: (frame := window_frame('OrbitEdgeHandle')) is not None and abs(frame[1]-y1)>8, 'Native handle drag did not move')
end_frame = window_frame('OrbitEdgeHandle')
assert end_frame is not None
(ARTIFACTS/'edge-gesture-metrics.json').write_text(json.dumps({'method':'ADB 350 ms real swipe; includes ADB and polling overhead, not frame latency','start_frame':start_frame,'end_frame':end_frame,'elapsed_ms':(time.perf_counter()-started)*1000},indent=2)+'\n')
(ARTIFACTS/'edge-dragged-handle.png').write_bytes(adb('exec-out','screencap','-p'))
snapshot_metrics('edge-active')
time.sleep(10)
snapshot_metrics('edge-idle-10s')
x1,y1,x2,y2=end_frame
adb('shell','input','tap',str((x1+x2)//2),str((y1+y2)//2))
wait_for(lambda: window_present('OrbitEdgePanel'), 'Edge panel did not open')
(ARTIFACTS/'edge-pinned-apps.png').write_bytes(adb('exec-out','screencap','-p'))
tap(lambda a: a.get('content-desc','').startswith('Launch pinned ') and '(com.android.settings)' in a.get('content-desc',''))
wait_for(lambda: any('com.android.settings/' in line for line in adb('shell','dumpsys','activity','activities').decode(errors='replace').splitlines() if 'mResumedActivity' in line or 'topResumedActivity' in line), 'Edge did not launch real Settings')
(ARTIFACTS/'edge-real-settings.png').write_bytes(adb('exec-out','screencap','-p'))
adb('shell','appops','set','com.orbit.launcher','SYSTEM_ALERT_WINDOW','ignore')
wait_for(lambda: not window_present('OrbitEdgeHandle') and not window_present('OrbitEdgePanel'), 'Revoked overlay remains visible')
print('Overlay consent, pinned real app launch and revocation passed')
return_to_workspace()
open_catalog()
tap(lambda a: a.get('content-desc','').startswith('Remove ') and '(com.android.settings)' in a.get('content-desc',''))
find(lambda a: a.get('content-desc','').startswith('Pin ') and '(com.android.settings)' in a.get('content-desc',''))
print('Native pin removal passed')

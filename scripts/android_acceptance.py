"""Verify real Android emulator UI and save evidence; fail if the workspace is blank."""
from pathlib import Path
import subprocess
import time
import xml.etree.ElementTree as ET
ROOT = Path(__file__).resolve().parents[1]
ARTIFACTS = ROOT / 'artifacts/android'; ARTIFACTS.mkdir(parents=True, exist_ok=True)
def adb(*args): return subprocess.check_output(['adb', *args], timeout=60)
adb('install', '-r', str(ROOT / 'apps/android/app/build/outputs/apk/debug/app-debug.apk'))
adb('shell', 'am', 'start', '-W', '-n', 'com.orbit.launcher/.MainActivity')
for _ in range(12):
    time.sleep(3)
    adb('shell', 'uiautomator', 'dump', '/sdcard/orbit-ui.xml')
    xml = adb('shell', 'cat', '/sdcard/orbit-ui.xml')
    tree = ET.fromstring(xml)
    labels = [x.attrib.get('text','') + ' ' + x.attrib.get('content-desc','') for x in tree.iter('node')]
    if any('Focus' in value for value in labels) and any('Universal Search' in value for value in labels):
        (ARTIFACTS / 'workspace.xml').write_bytes(xml)
        (ARTIFACTS / 'workspace.png').write_bytes(adb('exec-out', 'screencap', '-p'))
        print('Android workspace rendered and accessible'); break
else:
    raise SystemExit('Android runtime initialization/accessibility gate failed')

# An actual system app must appear, survive an Orbit process restart as a pin,
# and launch its real Android component. No mocked package list or web URL.
import re

def dump():
    adb('shell', 'uiautomator', 'dump', '/sdcard/orbit-ui.xml')
    return ET.fromstring(adb('shell', 'cat', '/sdcard/orbit-ui.xml'))

def find(predicate, attempts=8):
    for _ in range(attempts):
        for node in dump().iter('node'):
            if predicate(node.attrib): return node.attrib
        time.sleep(2)
    raise AssertionError('Expected real device UI element missing')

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
adb('shell','am','start','-W','-n','com.orbit.launcher/.MainActivity')
open_catalog()
tap(lambda a: a.get('content-desc','').startswith('Remove ') and '(com.android.settings)' in a.get('content-desc',''))
find(lambda a: a.get('content-desc','').startswith('Pin ') and '(com.android.settings)' in a.get('content-desc',''))
print('Native pin removal passed')

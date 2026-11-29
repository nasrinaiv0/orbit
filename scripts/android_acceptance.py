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

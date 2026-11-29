"""Run simulator UI tests on the available iPhone and iPad without signing."""
import json
from pathlib import Path
import subprocess
ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'artifacts/ios'; ART.mkdir(parents=True, exist_ok=True)
IOS = ROOT / 'apps/ios'
subprocess.run(['xcodegen','generate'], cwd=IOS, check=True)
devices = json.loads(subprocess.check_output(['xcrun','simctl','list','devices','available','-j']))['devices']
for family in ['iPhone','iPad']:
    choices = [d for group in devices.values() for d in group if family in d['name'] and d.get('isAvailable')]
    if not choices: raise SystemExit(f'No {family} simulator available')
    device = choices[-1]
    subprocess.run(['xcodebuild','-project','Orbit.xcodeproj','-scheme','Orbit','-destination',f'platform=iOS Simulator,id={device["udid"]}','-resultBundlePath',str(ART / f'{family}.xcresult'),'CODE_SIGNING_ALLOWED=NO','test'], cwd=IOS, check=True)

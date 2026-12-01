"""Run simulator UI tests on the available iPhone and iPad without signing."""
import json
from pathlib import Path
import subprocess
ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'artifacts/ios'; ART.mkdir(parents=True, exist_ok=True)
IOS = ROOT / 'apps/ios'
subprocess.run(['xcodegen','generate'], cwd=IOS, check=True)
devices = json.loads(subprocess.check_output(['xcrun','simctl','list','devices','available','-j']))['devices']
failures = []
for family in ['iPhone','iPad']:
    choices = [d for group in devices.values() for d in group if family in d['name'] and d.get('isAvailable')]
    if not choices: raise SystemExit(f'No {family} simulator available')
    device = choices[-1]
    result = subprocess.run(['xcodebuild','-project','Orbit.xcodeproj','-scheme','Orbit','-destination',f'platform=iOS Simulator,id={device["udid"]}','-resultBundlePath',str(ART / f'{family}.xcresult'),'CODE_SIGNING_ALLOWED=NO','test'], cwd=IOS, check=False)
    if result.returncode: failures.append(family)
    bundle = ART / f'{family}.xcresult'
    if bundle.exists():
        exported = subprocess.run(['xcrun','xcresulttool','export','attachments','--path',str(bundle),'--output-path',str(ART / f'{family}-attachments')], check=False)
        if exported.returncode: failures.append(f'{family} attachment export')
if failures: raise SystemExit('Failed native acceptance: ' + ', '.join(failures))

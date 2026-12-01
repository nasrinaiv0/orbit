"""Package the exact compiled workspace into both native hosts; no network or signing."""
from pathlib import Path
import hashlib
import json
import shutil
import subprocess
ROOT = Path(__file__).resolve().parents[1]
subprocess.run(['npm', 'run', 'build'], cwd=ROOT, check=True)
source = ROOT / 'dist'
manifest = {str(p.relative_to(source)): hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(source.rglob('*')) if p.is_file()}
for destination in (ROOT / 'apps/android/generated/assets', ROOT / 'apps/ios/generated/Workspace'):
    shutil.rmtree(destination, ignore_errors=True)
    shutil.copytree(source, destination)
    (destination / 'asset-integrity.json').write_text(json.dumps(manifest, sort_keys=True, indent=2) + '\n')
    for name, digest in manifest.items():
        assert hashlib.sha256((destination / name).read_bytes()).hexdigest() == digest
print(f'Packaged and verified {len(manifest)} files per native host')

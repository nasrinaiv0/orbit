"""Compile canonical TypeScript and package only runtime assets."""
from pathlib import Path
import shutil
import subprocess
ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
def main():
    shutil.rmtree(DIST, ignore_errors=True)
    subprocess.run(["tsc", "-p", "tsconfig.json"], cwd=ROOT, check=True)
    for name in ("index.html", "styles.css"):
        shutil.copy2(ROOT / "apps/web" / name, DIST / "apps/web" / name)
    shutil.copy2(ROOT / "packages/core/src/designTokens.json", DIST / "packages/core/src/designTokens.json")
    (DIST / "index.html").write_text('<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=./apps/web/"><title>Orbit</title><a href="./apps/web/">Open Orbit</a></html>', encoding="utf-8")
if __name__ == "__main__":
    main()

"""Reject handwritten JavaScript and run TypeScript regression tests."""
from pathlib import Path
import shutil
import re
import subprocess
ROOT = Path(__file__).resolve().parents[1]
for folder in ("apps", "packages", "scripts", "tests"):
    for path in (ROOT / folder).rglob("*"):
        relative = path.relative_to(ROOT).parts
        if relative[:3] in (("apps", "android", "generated"), ("apps", "ios", "generated")):
            continue
        if path.is_file() and path.suffix in (".js", ".mjs", ".cjs", ".jsx"):
            raise SystemExit(f"Handwritten JavaScript forbidden: {path.relative_to(ROOT)}")
        if path.is_file() and path.suffix in (".ts", ".tsx"):
            if re.search(r"^\s*//\s*@ts-(?:nocheck|ignore|expect-error)\b", path.read_text(encoding="utf-8"), re.M):
                raise SystemExit(f"TypeScript suppression forbidden: {path.relative_to(ROOT)}")
subprocess.run(["tsc", "--noEmit", "-p", "tsconfig.json"], cwd=ROOT, check=True)
shutil.rmtree(ROOT / ".test-build", ignore_errors=True)
subprocess.run(["tsc", "-p", "tsconfig.test.json"], cwd=ROOT, check=True)
subprocess.run(["node", "--test", *[str(p) for p in sorted((ROOT / ".test-build/tests").glob("*.test.js"))]], cwd=ROOT, check=True)

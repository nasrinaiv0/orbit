"""Summarize captured CI counters; missing data stays missing, not zero."""
from pathlib import Path
import argparse
import json
import re


def parse_metrics(root: Path) -> dict:
    def read(path):
        return path.read_text(errors='replace') if path.is_file() else ''

    def number(text, pattern, cast=int):
        m = re.search(pattern, text, re.M)
        return cast(m.group(1)) if m else None

    report = {'scope': 'CI emulator/Chromium only; not physical device FPS or battery drain', 'android': {}}
    for stage in ('before-edge', 'edge-drag-baseline', 'edge-active', 'edge-idle-10s'):
        mem = read(root / f'{stage}-meminfo.txt')
        gfx = read(root / f'{stage}-gfxinfo.txt')
        battery = read(root / f'{stage}-batterystats.txt')
        report['android'][stage] = {
            'pss_kib': number(mem, r'TOTAL PSS:\s*(\d+)'),
            'rss_kib': number(mem, r'TOTAL RSS:\s*(\d+)'),
            'rendered_frames': number(gfx, r'^Total frames rendered:\s*(\d+)'),
            'janky_frames': number(gfx, r'^Janky frames:\s*(\d+)'),
            'p95_ms': number(gfx, r'^95th percentile:\s*(\d+)ms'),
            'battery_counters_present': bool(battery),
            'cpu_power_unsupported': bool(re.search(r'\bCPU\s*:\s*-1 \(unsupported\)', battery)) if battery else None,
            'screen_power_unsupported': bool(re.search(r'\bSCREEN_ON\s*:\s*-1 \(unsupported\)', battery)) if battery else None,
            'physical_battery_drain_mah': None,
        }
    for name in ('edge-gesture-metrics.json', 'desktop-gesture-metrics.json'):
        path = root / name
        if path.is_file():
            report[name.removesuffix('.json')] = json.loads(path.read_text())
    return report


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    args = parser.parse_args()
    print(json.dumps(parse_metrics(args.directory), indent=2))

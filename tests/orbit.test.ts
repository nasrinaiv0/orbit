// Strict TypeScript tests using Node’s built-in runtime test runner.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeAndInspectTarget
} from '../packages/core/src/capabilityEngine.js';
import {
  getSafeBounds,
  clampWindowRect,
  detectSnapZone,
  computeSnappedRect,
  computeVerticalSplitRects,
  computeAutoTileRects
} from '../packages/core/src/windowEngine.js';

test('Security: blocks javascript:, data:, and vbscript: URI schemes', () => {
  assert.equal(sanitizeAndInspectTarget('javascript:alert(1)', 'web').valid, false);
  assert.equal(sanitizeAndInspectTarget('data:text/html,<script>alert(1)</script>', 'web').valid, false);
  assert.equal(sanitizeAndInspectTarget('vbscript:msgbox(1)', 'web').valid, false);
});

test('Security: blocks unapproved custom URI schemes while allowing approved deep links', () => {
  assert.equal(sanitizeAndInspectTarget('evilapp://steal', 'deeplink').valid, false);
  const ok = sanitizeAndInspectTarget('obsidian://open?vault=Main', 'deeplink', 'ios');
  assert.equal(ok.valid, true);
  assert.equal(ok.mode, 'native-deeplink');
});

test('Capability Engine: detects frame-restricted SaaS hosts and falls back safely', () => {
  const linear = sanitizeAndInspectTarget('https://linear.app/team', 'web', 'web');
  assert.equal(linear.valid, true);
  assert.equal(linear.mode, 'external-fallback');

  const wiki = sanitizeAndInspectTarget('https://en.m.wikipedia.org/wiki/Spatial_computing', 'web', 'web');
  assert.equal(wiki.valid, true);
  assert.equal(wiki.mode, 'sandboxed-iframe');
});

test('Window Engine: clamps off-screen coordinates and enforces minimum dimensions', () => {
  const bounds = getSafeBounds({ width: 1280, height: 800 }, 'bottom');
  const clamped = clampWindowRect({ x: -200, y: -50, w: 100, h: 90 }, bounds);
  assert.equal(clamped.x, bounds.left);
  assert.equal(clamped.y, bounds.top);
  assert.equal(clamped.w, 280);
  assert.equal(clamped.h, 220);
});

test('Window Engine: detects left, right, and top magnetic snap zones accurately', () => {
  const bounds = getSafeBounds({ width: 1440, height: 900 }, 'bottom');
  assert.equal(detectSnapZone({ x: 20, y: 300 }, bounds), 'left');
  assert.equal(detectSnapZone({ x: 1420, y: 300 }, bounds), 'right');
  assert.equal(detectSnapZone({ x: 700, y: 70 }, bounds), 'top');
  assert.equal(detectSnapZone({ x: 700, y: 400 }, bounds), null);
});

test('Window Engine: computes exact split-screen and auto-tile rectangles', () => {
  const bounds = getSafeBounds({ width: 1200, height: 800 }, 'bottom');
  const left = computeSnappedRect('left', bounds, 12);
  const right = computeSnappedRect('right', bounds, 12);
  assert.ok(left && right);
  assert.equal(left.w + right.w + 12 <= bounds.width, true);
  assert.equal(right.x, left.x + left.w + 12);

  const tiled = computeAutoTileRects(3, bounds, 12);
  assert.equal(tiled.length, 3);
  assert.equal(tiled[0].x, bounds.left);
  assert.equal(tiled[2].x > tiled[1].x, true);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMaskClipPath,
  evaluateEasing,
  evaluateLayerTransform,
  interpolateProperty,
  removeKeyframe,
  samplePropertyCurve,
  solveCubicBezier,
  splitLayerAtTime,
  upsertKeyframe,
} from './interpolation';
import { exportProjectToHtml } from './htmlExporter';
import { DEMO_PROJECTS } from './presets';

test('cubic-bezier solver respects boundary conditions and midpoints', () => {
  assert.equal(solveCubicBezier(0, 0.42, 0, 0.58, 1), 0);
  assert.equal(solveCubicBezier(1, 0.42, 0, 0.58, 1), 1);
  const mid = solveCubicBezier(0.5, 0.42, 0, 0.58, 1);
  assert.ok(Math.abs(mid - 0.5) < 0.02, `expected ~0.5, got ${mid}`);
});

test('evaluateEasing supports linear, spring overshoot, and stepped modes', () => {
  assert.equal(evaluateEasing(0.35, 'linear'), 0.35);
  assert.equal(evaluateEasing(0.3, 'stepped'), 0.25);
  assert.equal(evaluateEasing(0.8, 'stepped'), 0.75);
  const springMid = evaluateEasing(0.35, 'spring');
  assert.ok(springMid > 0.5, 'spring curve accelerates quickly');
});

test('interpolateProperty clamps outside range and interpolates inside range', () => {
  const kfs = [
    { id: 'a', time: 1, value: 10, easing: 'linear' as const },
    { id: 'b', time: 3, value: 50, easing: 'linear' as const },
  ];
  assert.equal(interpolateProperty(kfs, 0, 0.2), 10);
  assert.equal(interpolateProperty(kfs, 0, 2.0), 30);
  assert.equal(interpolateProperty(kfs, 0, 4.5), 50);
  assert.equal(interpolateProperty(undefined, 42, 2.0), 42);
});

test('upsertKeyframe inserts sorted and updates nearby timestamps, removeKeyframe deletes by id', () => {
  let kfs = upsertKeyframe([], 3.0, 80, 'easeOut');
  kfs = upsertKeyframe(kfs, 1.0, 20, 'linear');
  assert.equal(kfs.length, 2);
  assert.equal(kfs[0].time, 1.0);
  assert.equal(kfs[1].time, 3.0);

  // Update within epsilon
  kfs = upsertKeyframe(kfs, 1.03, 25, 'spring');
  assert.equal(kfs.length, 2);
  assert.equal(kfs[0].value, 25);
  assert.equal(kfs[0].easing, 'spring');

  const afterRemove = removeKeyframe(kfs, kfs[0].id);
  assert.equal(afterRemove.length, 1);
  assert.equal(afterRemove[0].time, 3.0);
});

test('samplePropertyCurve returns expected sample count and evaluates layer active window', () => {
  const layer = DEMO_PROJECTS[0].layers[1];
  const inactive = evaluateLayerTransform(layer, 0.1);
  assert.equal(inactive.active, false);
  const active = evaluateLayerTransform(layer, 2.5);
  assert.equal(active.active, true);

  const curve = samplePropertyCurve(layer.keyframes.x, layer.baseTransform.x, 12, 24);
  assert.equal(curve.length, 25);
});

test('exportProjectToHtml compiles complete standalone HTML with Tailwind and runtime', () => {
  const html = exportProjectToHtml(DEMO_PROJECTS[0]);
  assert.ok(html.includes('<!doctype html>'));
  assert.ok(html.includes('cdn.tailwindcss.com'));
  assert.ok(html.includes('k-layer-layer_flow_card'));
  assert.ok(html.includes('solveBezier'));
});

test('computeMaskClipPath generates shapes when enabled and undefined when disabled', () => {
  assert.equal(
    computeMaskClipPath({
      enabled: false,
      shape: 'circle',
      x: 50,
      y: 50,
      width: 60,
      height: 60,
      radius: 12,
    }),
    undefined
  );

  const circle = computeMaskClipPath({
    enabled: true,
    shape: 'circle',
    x: 50,
    y: 50,
    width: 60,
    height: 60,
    radius: 12,
  });
  assert.equal(circle, 'ellipse(30.0% 30.0% at 50.0% 50.0%)');

  const rounded = computeMaskClipPath({
    enabled: true,
    shape: 'rounded',
    x: 50,
    y: 50,
    width: 80,
    height: 80,
    radius: 20,
  });
  assert.equal(rounded, 'inset(10.0% 10.0% 10.0% 10.0% round 20%)');
});

test('splitLayerAtTime splits a layer cleanly at playhead and rejects out-of-bounds splits', () => {
  const layer = DEMO_PROJECTS[0].layers[0];
  assert.equal(splitLayerAtTime(layer, 0.1), null);
  const split = splitLayerAtTime(layer, 4.5);
  assert.ok(split !== null);
  const [first, second] = split;
  assert.equal(first.startTime, 0);
  assert.equal(first.endTime, 4.5);
  assert.equal(second.startTime, 4.5);
  assert.equal(second.endTime, 12);
});

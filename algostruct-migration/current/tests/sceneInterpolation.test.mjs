import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const AlgoStruct = loadAlgoStruct();
const { easeInOut, interpolateScenes, lerp, mergeBounds } = AlgoStruct.core;

test('easeInOut maps boundaries cleanly and is monotonic', () => {
  assert.equal(easeInOut(0), 0);
  assert.equal(easeInOut(0.5), 0.5);
  assert.equal(easeInOut(1), 1);
  assert.ok(easeInOut(0.25) < 0.25);
  assert.ok(easeInOut(0.75) > 0.75);
});

test('lerp interpolates numbers accurately', () => {
  assert.equal(lerp(10, 30, 0), 10);
  assert.equal(lerp(10, 30, 0.5), 20);
  assert.equal(lerp(10, 30, 1), 30);
});

test('mergeBounds expands to encompass both bounding boxes', () => {
  const b1 = { minX: 0, maxX: 100, minY: 10, maxY: 50, hasNodes: true };
  const b2 = { minX: -20, maxX: 80, minY: 30, maxY: 120, hasNodes: true };
  assert.deepEqual(mergeBounds(b1, b2), {
    minX: -20,
    maxX: 100,
    minY: 10,
    maxY: 120,
    hasNodes: true
  });

  const empty = { minX: 0, maxX: 0, minY: 0, maxY: 0, hasNodes: false };
  assert.deepEqual(mergeBounds(empty, b2), b2);
  assert.deepEqual(mergeBounds(b1, empty), b1);
});

test('interpolateScenes lerps matching records, fades entering/exiting items, and lerps floatingText', () => {
  const sceneA = {
    records: [
      { id: 'n1', interactive: false, shape: 'circle', x: 0, y: 0, r: 20, alpha: 1, fill: '#fff', stroke: '#000' },
      { id: 'old', interactive: false, shape: 'circle', x: 50, y: 50, r: 20, alpha: 1, fill: '#fff', stroke: '#000' }
    ],
    pointers: [{ id: 'p1', label: 'p_cur', x: 0, y: 10, w: 60, h: 40, fill: '#91F4F4', alpha: 1 }],
    connectors: [{ id: 'c1', route: 'straight', x1: 0, y1: 0, x2: 100, y2: 0, color: '#000', alpha: 1 }],
    overlays: []
  };
  const sceneB = {
    records: [
      { id: 'n1', interactive: false, shape: 'circle', x: 100, y: 40, r: 20, alpha: 1, fill: '#fff', stroke: '#000' },
      { id: 'new', interactive: false, shape: 'circle', x: 200, y: 80, r: 20, alpha: 1, fill: '#fff', stroke: '#000' }
    ],
    pointers: [{ id: 'p1', label: 'p_cur', x: 200, y: 10, w: 60, h: 40, fill: '#91F4F4', alpha: 1 }],
    connectors: [{ id: 'c1', route: 'straight', x1: 20, y1: 10, x2: 140, y2: 20, color: '#000', alpha: 1 }],
    overlays: [{ id: 'sw', kind: 'floatingText', x1: 0, y1: 0, x2: 100, y2: 0, text: 'A', font: '12px sans-serif', color: '#000' }]
  };

  const mid = interpolateScenes(sceneA, sceneB, 0.5);
  const n1 = mid.records.find(r => r.id === 'n1');
  assert.equal(n1.x, 50);
  assert.equal(n1.y, 20);

  const oldRec = mid.records.find(r => r.id === 'old');
  assert.ok(oldRec.alpha !== undefined);
  assert.ok(Math.abs(oldRec.alpha - 0.425) < 1e-6);

  const newRec = mid.records.find(r => r.id === 'new');
  assert.equal(newRec.alpha, 0.8);

  assert.equal(mid.pointers[0].x, 100);
  assert.equal(mid.connectors[0].x2, 120);

  const sw = mid.overlays.find(o => o.id === 'sw');
  assert.ok(sw && sw.kind === 'floatingText');
  assert.equal(sw.progress, 0.5);
});

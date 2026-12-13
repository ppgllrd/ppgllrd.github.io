import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

const AlgoStruct = loadAlgoStruct([
  'shared/js/core/SceneEngine.js',
  'shared/js/families/arrayCommon.js',
  'apps/arraydeque/model.js',
  'apps/arraydeque/layout.js',
  'apps/arraydeque/adapter.js',
  'apps/arraydeque/descriptor.js',
  'apps/arraydeque/app.js'
]);

const { core, domains } = AlgoStruct;
const { arraydeque } = domains;
const { CORE_THEMES, VISUAL_STANDARD: S } = core;

test.afterEach(() => {
  core.setInterpolateNullPointerArrows(true);
});

test('ArrayDequeModel circular prepend, append, firstOp, lastOp, deleteFirst, deleteLast & clear', () => {
  // Start empty with capacity 4
  const empty = arraydeque.createEmptyState(4);
  let m = new arraydeque.ArrayDequeModel(empty);

  assert.equal(m.isEmpty().result, true);
  assert.equal(m.sizeOp().result, 0);
  assert.equal(m.firstOp().result, null);
  assert.equal(m.lastOp().result, null);
  assert.equal(m.deleteFirst().result, null);
  assert.equal(m.deleteLast().result, null);

  // Prepend on empty wraps first from 0 to cap - 1 = 3, with first === last === 3
  let r = m.prepend(10);
  assert.equal(r.nextState.first, 3);
  assert.equal(r.nextState.last, 3);
  assert.equal(r.nextState.size, 1);
  assert.deepEqual(arraydeque.activeList(r.nextState.storage, r.nextState.first, r.nextState.size, r.nextState.capacity), [10]);

  // Single-element scene renders combined 'first/last' role label
  const singleSnap = r.snapshots[r.snapshots.length - 1];
  const singleScene = arraydeque.ArrayDequeSceneCompiler.compile({
    snapA: { ...singleSnap, resolved: arraydeque.ArrayDequeLayout.resolve(singleSnap) },
    snapB: null,
    t: 0,
    rawMorphProgress: 0,
    playbackState: 'IDLE',
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  assert.ok(singleScene.overlays.some(ov => ov.kind === 'textLabel' && ov.text === 'first/last'));

  // Append wraps last from 3 to 0 -> [10, 20]
  m = new arraydeque.ArrayDequeModel(r.nextState);
  r = m.append(20);
  assert.equal(r.nextState.first, 3);
  assert.equal(r.nextState.last, 0);
  assert.equal(r.nextState.size, 2);
  assert.deepEqual(arraydeque.activeList(r.nextState.storage, r.nextState.first, r.nextState.size, r.nextState.capacity), [10, 20]);

  // Prepend 5 -> first moves 3 -> 2 -> [5, 10, 20]
  m = new arraydeque.ArrayDequeModel(r.nextState);
  r = m.prepend(5);
  assert.equal(r.nextState.first, 2);
  assert.equal(r.nextState.last, 0);
  assert.equal(r.nextState.size, 3);
  assert.deepEqual(arraydeque.activeList(r.nextState.storage, r.nextState.first, r.nextState.size, r.nextState.capacity), [5, 10, 20]);

  // Append 30 fills capacity 4 -> [5, 10, 20, 30]
  m = new arraydeque.ArrayDequeModel(r.nextState);
  r = m.append(30);
  assert.equal(r.nextState.first, 2);
  assert.equal(r.nextState.last, 1);
  assert.equal(r.nextState.size, 4);
  assert.deepEqual(arraydeque.activeList(r.nextState.storage, r.nextState.first, r.nextState.size, r.nextState.capacity), [5, 10, 20, 30]);

  // Inspect first and last
  m = new arraydeque.ArrayDequeModel(r.nextState);
  const fRes = m.firstOp();
  assert.equal(fRes.result, 5);
  assert.ok(fRes.snapshots.some(s => (s.meta.greenReferenceCells || []).includes(2)));

  const lRes = m.lastOp();
  assert.equal(lRes.result, 30);
  assert.ok(lRes.snapshots.some(s => (s.meta.greenReferenceCells || []).includes(1)));

  // DeleteLast removes 30, retreats last 1 -> 0
  const dl = m.deleteLast();
  assert.equal(dl.result, 30);
  assert.equal(dl.nextState.first, 2);
  assert.equal(dl.nextState.last, 0);
  assert.equal(dl.nextState.size, 3);
  assert.ok(dl.snapshots.some(s => (s.meta.crossCells || []).includes(1)));

  // DeleteFirst removes 5, advances first 2 -> 3
  const df = new arraydeque.ArrayDequeModel(dl.nextState).deleteFirst();
  assert.equal(df.result, 5);
  assert.equal(df.nextState.first, 3);
  assert.equal(df.nextState.last, 0);
  assert.equal(df.nextState.size, 2);
  assert.ok(df.snapshots.some(s => (s.meta.crossCells || []).includes(2)));

  // Clear resets first = 0, last = cap - 1, size = 0
  const clr = new arraydeque.ArrayDequeModel(df.nextState).clear();
  assert.equal(clr.nextState.size, 0);
  assert.equal(clr.nextState.first, 0);
  assert.equal(clr.nextState.last, 3);
});

test('ArrayDequeModel 2x reallocation preserves logical order for both prepend and append', () => {
  const fullWrapped = {
    storage: [30, 40, 10, 20],
    capacity: 4,
    first: 2,
    last: 1,
    size: 4
  };

  // 1. Prepend on full wrapped deque: linearizes [10,20,30,40] into 0..3, then prepends 5 at index 7
  const preRes = new arraydeque.ArrayDequeModel(fullWrapped).prepend(5);
  assert.equal(preRes.nextState.capacity, 8);
  assert.equal(preRes.nextState.first, 7);
  assert.equal(preRes.nextState.last, 3);
  assert.equal(preRes.nextState.size, 5);
  assert.deepEqual(
    arraydeque.activeList(preRes.nextState.storage, preRes.nextState.first, preRes.nextState.size, preRes.nextState.capacity),
    [5, 10, 20, 30, 40]
  );

  // 2. Append on full wrapped deque: linearizes [10,20,30,40] into 0..3, then appends 50 at index 4
  const appRes = new arraydeque.ArrayDequeModel(fullWrapped).append(50);
  assert.equal(appRes.nextState.capacity, 8);
  assert.equal(appRes.nextState.first, 0);
  assert.equal(appRes.nextState.last, 4);
  assert.equal(appRes.nextState.size, 5);
  assert.deepEqual(
    arraydeque.activeList(appRes.nextState.storage, appRes.nextState.first, appRes.nextState.size, appRes.nextState.capacity),
    [10, 20, 30, 40, 50]
  );

  // Verify full reallocation sequence steps (old+new -> copy -> move pointer -> GC red cross -> move new array up)
  for (const res of [preRes, appRes]) {
    const snaps = res.snapshots;
    const hasBothArrays = s => {
      const cells = s.meta?.cells || [];
      return cells.some(c => String(c.id).startsWith('old')) && cells.some(c => String(c.id).startsWith('new'));
    };
    const allocIdx = snaps.findIndex(s => hasBothArrays(s) && s.meta.arrayPointerId === 'old0');
    const copyIdx = snaps.findIndex((s, i) => i > allocIdx && hasBothArrays(s) && (s.meta.ghosts || []).length > 0);
    const ptrMoveIdx = snaps.findIndex((s, i) => i > copyIdx && hasBothArrays(s) && s.meta.arrayPointerId === 'new0' && !s.meta.crossOldArray);
    const gcIdx = snaps.findIndex((s, i) => i > ptrMoveIdx && hasBothArrays(s) && s.meta.arrayPointerId === 'new0' && s.meta.crossOldArray === true);
    const moveUpIdx = snaps.findIndex((s, i) => i > gcIdx && !(s.meta?.cells || []).some(c => String(c.id).startsWith('old')) && (s.meta?.cells || []).some(c => c.fromId === 'new0'));
    assert.ok(allocIdx >= 0 && copyIdx > allocIdx && ptrMoveIdx > copyIdx && gcIdx > ptrMoveIdx && moveUpIdx > gcIdx);
  }
});

test('ArrayDequeSceneCompiler compiles wrapped scene, VISUAL_STANDARD metrics, and null-pointer retraction in light/dark themes', () => {
  const sample = arraydeque.createSampleState(6);
  const idle = new arraydeque.ArrayDequeModel(sample).buildIdleSnapshot();
  const resolved = arraydeque.ArrayDequeLayout.resolve(idle);

  for (const themeName of ['light', 'dark']) {
    const theme = CORE_THEMES[themeName];
    const scene = arraydeque.ArrayDequeSceneCompiler.compile({
      snapA: { ...idle, resolved },
      snapB: null,
      t: 0,
      rawMorphProgress: 0,
      playbackState: 'IDLE',
      theme,
      hoveredRecordId: null
    });

    assert.ok(scene.pointers.some(p => p.id === 'ptr:deque' && p.label === 'deque'));
    assert.ok(scene.records.some(r => r.id === 'struct:elements'));
    assert.ok(scene.records.some(r => r.id === 'struct:first'));
    assert.ok(scene.records.some(r => r.id === 'struct:last'));
    assert.ok(scene.records.some(r => r.id === 'struct:size'));
    assert.ok(scene.connectors.some(c => c.route === 'polyline' && c.id === 'deque:wrapArrow:poly'));
    assert.ok(scene.overlays.some(ov => ov.kind === 'textLabel' && ov.text === 'first'));
    assert.ok(scene.overlays.some(ov => ov.kind === 'textLabel' && ov.text === 'last'));

    for (const ptr of scene.pointers) {
      assert.equal(ptr.w, S.cell);
      assert.equal(ptr.h, S.cell);
      assert.equal(ptr.radius, S.radius);
      assert.equal(ptr.insetStroke, true);
    }

    const bounds = arraydeque.ArrayDequeLayout.getBounds(resolved);
    assert.ok(bounds && Number.isFinite(bounds.minX) && Number.isFinite(bounds.maxY));
  }

  // Null-pointer retraction on deleteLast
  const m = new arraydeque.ArrayDequeModel({ storage: [5, 9, null, null], first: 0, last: 1, size: 2, capacity: 4 });
  const dl = m.deleteLast();
  const snaps = dl.snapshots.map(s => ({ ...s, resolved: arraydeque.ArrayDequeLayout.resolve(s) }));
  const idx = snaps.findIndex((s, i) => {
    if (i + 1 >= snaps.length) return false;
    const cA = s.resolved.cells.find(c => c.i === 1);
    const cB = snaps[i + 1].resolved.cells.find(c => c.i === 1);
    const aActive = cA && arraydeque.isActiveIndex(1, s.resolved) && cA.v != null;
    const bActive = cB && arraydeque.isActiveIndex(1, snaps[i + 1].resolved) && cB.v != null;
    return aActive && !bActive;
  });
  assert.ok(idx >= 0, 'Expected deleteLast cell[1] -> null transition');

  core.setInterpolateNullPointerArrows(true);
  const midRetract = arraydeque.ArrayDequeSceneCompiler.compile({
    snapA: snaps[idx],
    snapB: snaps[idx + 1],
    t: 0.5,
    rawMorphProgress: 0.5,
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  assert.ok(midRetract.connectors.some(c => c.id === 'cell:c1:arrow'));

  core.setInterpolateNullPointerArrows(false);
  const midDrop = arraydeque.ArrayDequeSceneCompiler.compile({
    snapA: snaps[idx],
    snapB: snaps[idx + 1],
    t: 0.5,
    rawMorphProgress: 0.5,
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  assert.equal(midDrop.connectors.find(c => c.id === 'cell:c1:arrow'), undefined);
});

test('arraydeque.html loads shared arrayCommon and registers plugin cleanly', () => {
  const html = fs.readFileSync(path.join(ROOT_DIR, 'arraydeque.html'), 'utf8');
  assert.ok(html.includes('shared/js/families/arrayCommon.js'));
  assert.ok(html.includes('shared/js/core/semanticScene.js'));
  assert.ok(html.includes('data-app="arraydeque"'));

  const plugin = AlgoStruct.getApp('arraydeque');
  assert.ok(plugin);
  assert.equal(plugin.descriptor.id, 'arraydeque');
  const stats = plugin.getStats(arraydeque.createSampleState(6));
  assert.ok(stats.metaText.includes('first: 4') && stats.metaText.includes('last: 1'));
});

import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { CORE_THEMES } from '../../core/themes';
import { ArrayQueueSceneCompiler } from './adapter';
import { ArrayQueueLayout } from './layout';
import { arrayQueueModel, arrayQueueSnapshots, arrayQueueState, queueValues } from './model';

test('circular queue wraps, resizes in FIFO order, and clears references', () => {
  const model = arrayQueueModel(arrayQueueState(3));
  model.enqueue(1); model.enqueue(2); model.enqueue(3);
  model.dequeue(); model.enqueue(4);
  assert.deepEqual(model.storage, [4, 2, 3]);
  assert.equal(model.first, 1);
  assert.equal(model.last, 0);
  const wrapped = model.snapshot('wrapped');
  model.enqueue(5);
  assert.equal(model.capacity, 6);
  assert.deepEqual(queueValues(model), [2, 3, 4, 5]);
  assert.ok(model.snapshots.some(s => s.ghosts?.length));
  assert.ok(model.snapshots.some(s => s.crossCells?.length));
  model.clear();
  assert.equal(model.size, 0);
  assert.deepEqual(model.storage, [null, null, null, null, null, null]);
  model.dequeue(); model.firstOp(); model.isEmpty(); model.showSize();
  assert.ok(model.snapshots.some(s => s.text.includes('EmptyQueueException')));
  const snap = arrayQueueSnapshots([wrapped])[0], opts = {};
  const scene = ArrayQueueSceneCompiler.compile({
    snapA: { ...snap, resolved: ArrayQueueLayout.resolve(snap, opts) }, snapB: null, t: 0, rawMorphProgress: 0,
    playbackState: 'IDLE', theme: CORE_THEMES.light, viewOpts: opts, hoveredRecordId: null, dimGroupIds: null
  });
  assert.ok(scene.connectors.some(c => c.id === 'wrap-head'));
});

test('all queue snapshots and transitions compile in both themes', () => {
  const model = arrayQueueModel(arrayQueueState(2));
  model.enqueue(1); model.enqueue(2); model.dequeue(); model.enqueue(3); model.enqueue(4);
  model.firstOp(); model.clear();
  const opts = {}, snaps = arrayQueueSnapshots(model.snapshots).map(s => ({ ...s, resolved: ArrayQueueLayout.resolve(s, opts) }));
  for (let i = 0; i < snaps.length; i++) for (const theme of [CORE_THEMES.light, CORE_THEMES.dark]) {
    const scene = ArrayQueueSceneCompiler.compile({
      snapA: snaps[i], snapB: snaps[i + 1] ?? null, t: 0.5, rawMorphProgress: 0.5,
      playbackState: 'MORPH', theme, viewOpts: opts, hoveredRecordId: null, dimGroupIds: null
    });
    for (const c of scene.connectors) assert.ok([c.x1, c.y1, c.x2, c.y2].every(Number.isFinite));
  }
});

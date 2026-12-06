import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { CORE_THEMES } from '../../core/themes';
import { ArrayStackSceneCompiler } from './adapter';
import { ArrayStackLayout } from './layout';
import { arrayStackModel, arrayStackSnapshots, arrayStackState } from './model';

test('push doubles the backing array, pop clears the reference, and clear removes all elements', () => {
  const model = arrayStackModel(arrayStackState([], 1));
  model.push(4); model.push(8);
  assert.deepEqual(model.values, [4, 8]);
  assert.equal(model.capacity, 2);
  assert.ok(model.snapshots.some(s => s.cells.some(c => c.id === 'new1')));
  assert.ok(model.snapshots.some(s => s.ghosts?.length));
  model.top(); model.pop();
  assert.deepEqual(model.values, [4]);
  assert.equal(model.storage[1], null);
  assert.ok(model.snapshots.some(s => s.cells.some(c => c.garbageV === 8)));
  model.clear();
  assert.deepEqual(model.values, []);
  assert.deepEqual(model.storage, [null, null]);
  model.pop(); model.top(); model.isEmpty(); model.showSize();
  assert.ok(model.snapshots.some(s => s.text.includes('EmptyStackException')));
});

test('all snapshots and transitions compile in both themes, including reallocation and GC', () => {
  const model = arrayStackModel(arrayStackState([], 1));
  model.push(2); model.push(3); model.top(); model.pop(); model.clear();
  const opts = {}, snaps = arrayStackSnapshots(model.snapshots).map(s => ({ ...s, resolved: ArrayStackLayout.resolve(s, opts) }));
  for (let i = 0; i < snaps.length; i++) for (const theme of [CORE_THEMES.light, CORE_THEMES.dark]) {
    const scene = ArrayStackSceneCompiler.compile({
      snapA: snaps[i], snapB: snaps[i + 1] ?? null, t: 0.5, rawMorphProgress: 0.5,
      playbackState: 'MORPH', theme, viewOpts: opts, hoveredRecordId: null, dimGroupIds: null
    });
    for (const c of scene.connectors) assert.ok([c.x1, c.y1, c.x2, c.y2].every(Number.isFinite));
  }
  const garbage = snaps.find(s => s.meta.crossCells?.length)!;
  const scene = ArrayStackSceneCompiler.compile({
    snapA: garbage, snapB: null, t: 0, rawMorphProgress: 0, playbackState: 'IDLE',
    theme: CORE_THEMES.light, viewOpts: opts, hoveredRecordId: null, dimGroupIds: null
  });
  assert.ok(scene.overlays.some(o => o.kind === 'cross'));
});

import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { CORE_THEMES } from '../../core/themes';
import { JavaArrayListSceneCompiler } from './adapter';
import { JavaArrayListLayout } from './layout';
import { javaArrayListModel, javaArrayListSnapshots, javaArrayListState } from './model';

test('indexed operations resize, shift references, iterate and clear', () => {
  const model = javaArrayListModel(javaArrayListState([], 1));
  model.append(1); model.append(3); model.insert(1, 2);
  assert.deepEqual(model.values, [1, 2, 3]);
  assert.equal(model.capacity, 4);
  model.get(1); model.set(1, 5); model.iterate();
  assert.deepEqual(model.values, [1, 5, 3]);
  model.del(1);
  assert.deepEqual(model.values, [1, 3]);
  model.del(1);
  assert.deepEqual(model.values, [1]);
  assert.ok(model.snapshots.some(s => s.refArrows?.length));
  assert.ok(model.snapshots.some(s => s.iterators?.length));
  assert.ok(model.snapshots.some(s => s.crossObjectIds?.length));
  model.clear();
  assert.deepEqual(model.values, []);
});
test('all Java ArrayList transitions compile in both themes', () => {
  const model = javaArrayListModel(javaArrayListState([], 1));
  model.append(1); model.append(3); model.insert(1, 2); model.get(1); model.set(1, 4); model.iterate(); model.del(1); model.clear();
  const opts = {}, snaps = javaArrayListSnapshots(model.snapshots).map(s => ({ ...s, resolved: JavaArrayListLayout.resolve(s, opts) }));
  for (let i = 0; i < snaps.length; i++) for (const theme of [CORE_THEMES.light, CORE_THEMES.dark]) {
    const scene = JavaArrayListSceneCompiler.compile({
      snapA: snaps[i], snapB: snaps[i + 1] ?? null, t: 0.5, rawMorphProgress: 0.5,
      playbackState: 'MORPH', theme, viewOpts: opts, hoveredRecordId: null, dimGroupIds: null
    });
    for (const c of scene.connectors) assert.ok([c.x1, c.y1, c.x2, c.y2].every(Number.isFinite));
  }
});

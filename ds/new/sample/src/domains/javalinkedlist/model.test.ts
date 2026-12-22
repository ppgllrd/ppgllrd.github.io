import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { CORE_THEMES } from '../../core/themes';
import { JavaListSceneCompiler } from './adapter';
import { JavaListLayout } from './layout';
import { EMPTY_STATE, ListUtils, SnapshotRecorder, listModel, listSnapshots } from './model';

test('indexed list operations and iterator preserve the original trace and order', () => {
  const list = listModel(EMPTY_STATE), rec = new SnapshotRecorder();
  assert.deepEqual(list.iterate(rec), []);
  list.append(3, rec); list.append(7, rec); list.prepend(1, rec);
  list.insert(2, 5, rec);
  assert.equal(list.get(2, rec), 5);
  list.set(2, 6, rec);
  assert.deepEqual(list.iterate(rec), [1, 3, 6, 7]);
  assert.equal(list.del(1, rec), 3);
  assert.equal(list.del(0, rec), 1);
  assert.equal(list.del(1, rec), 7);
  assert.deepEqual(ListUtils.toArray(list.state), [6]);
  list.clear(rec);
  assert.deepEqual(ListUtils.toArray(list.state), []);
  assert.ok(rec.snapshots.some(s => s.iterator && s.flashIterator));
  assert.ok(rec.snapshots.some(s => s.overArrowNodeIds.length));
  assert.ok(rec.snapshots.some(s => s.redStruct.includes('last')));
});

test('all snapshots and intermediate morphs compile with iterator and foreground layers', () => {
  const list = listModel(EMPTY_STATE), rec = new SnapshotRecorder();
  list.append(1, rec); list.append(3, rec); list.insert(1, 2, rec);
  list.iterate(rec); list.del(1, rec); list.clear(rec);
  const opts = {};
  const snaps = listSnapshots(rec).map(s => ({ ...s, resolved: JavaListLayout.resolve(s, opts) }));
  for (let i = 0; i < snaps.length; i++) for (const theme of [CORE_THEMES.light, CORE_THEMES.dark]) {
    const scene = JavaListSceneCompiler.compile({
      snapA: snaps[i], snapB: snaps[i + 1] ?? null, t: 0.5, rawMorphProgress: 0.5,
      playbackState: 'MORPH', theme, viewOpts: opts, hoveredRecordId: null, dimGroupIds: null
    });
    for (const connector of [...scene.connectors, ...(scene.foreground?.connectors || [])]) {
      assert.ok([connector.x1, connector.y1, connector.x2, connector.y2].every(Number.isFinite));
    }
  }
  const over = snaps.find(s => s.meta.overArrowNodeIds.length)!;
  const scene = JavaListSceneCompiler.compile({
    snapA: over, snapB: null, t: 0, rawMorphProgress: 0,
    playbackState: 'IDLE', theme: CORE_THEMES.light, viewOpts: opts, hoveredRecordId: null, dimGroupIds: null
  });
  assert.ok(scene.foreground?.records.some(r => r.id.startsWith('node:')));
  const iter = snaps.find(s => s.meta.iterator)!;
  const iterScene = JavaListSceneCompiler.compile({
    snapA: iter, snapB: null, t: 0, rawMorphProgress: 0,
    playbackState: 'IDLE', theme: CORE_THEMES.light, viewOpts: opts, hoveredRecordId: null, dimGroupIds: null
  });
  assert.ok(iterScene.pointers.some(p => p.id === 'iterator-current'));
});

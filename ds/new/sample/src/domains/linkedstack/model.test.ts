import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { CORE_THEMES } from '../../core/themes';
import { StackSceneCompiler } from './adapter';
import { StackLayout } from './layout';
import { EMPTY_STATE, SnapshotRecorder, StackUtils, UNINITIALIZED, V, stackModel, stackSnapshots } from './model';

test('push, top, pop and clear retain Java reference-assignment and GC steps', () => {
  const model = stackModel(EMPTY_STATE);
  const rec = new SnapshotRecorder(model.state);
  assert.equal(model.pop(rec), null);
  model.push(3, rec);
  model.push(7, rec);
  assert.deepEqual(StackUtils.toArray(model.state), [7, 3]);
  assert.equal(model.getTop(rec), 7);
  assert.equal(model.pop(rec), 7);
  assert.deepEqual(StackUtils.toArray(model.state), [3]);
  model.clear(rec);
  assert.equal(StackUtils.getSize(model.state), 0);
  assert.ok(rec.snapshots.some(s => s.nodes.some(n => n.next === UNINITIALIZED)));
  assert.ok(rec.snapshots.some(s => s.redStruct.includes('top')));
  assert.ok(rec.snapshots.some(s => s.crossNodes.length > 0));
});

test('all stack snapshots compile during transitions with both themes', () => {
  const model = stackModel(EMPTY_STATE);
  const rec = new SnapshotRecorder(model.state);
  model.push(3, rec); model.push(7, rec); model.pop(rec); model.clear(rec);
  const opts = {};
  const snaps = stackSnapshots(rec).map(s => ({ ...s, resolved: StackLayout.resolve(s, opts) }));
  for (let i = 0; i < snaps.length; i++) for (const theme of [CORE_THEMES.light, CORE_THEMES.dark]) {
    const scene = StackSceneCompiler.compile({
      snapA: snaps[i], snapB: snaps[i + 1] ?? null, t: 0.5, rawMorphProgress: 0.5,
      playbackState: 'MORPH', theme, viewOpts: opts, hoveredRecordId: null, dimGroupIds: null
    });
    for (const record of scene.records) assert.ok(Number.isFinite(record.x) && Number.isFinite(record.y));
    for (const connector of scene.connectors) {
      assert.ok([connector.x1, connector.y1, connector.x2, connector.y2].every(Number.isFinite));
    }
  }
  const allocated = snaps.find(s => s.meta.nodes.some(n => n.next === UNINITIALIZED))!;
  const scene = StackSceneCompiler.compile({
    snapA: allocated, snapB: null, t: 0, rawMorphProgress: 0,
    playbackState: 'IDLE', theme: CORE_THEMES.light, viewOpts: opts, hoveredRecordId: null, dimGroupIds: null
  });
  const node = scene.records.find(r => r.id.startsWith('node:'))!;
  assert.equal(node.x, V.originX);
  assert.equal(node.y, V.upY);
  assert.equal(node.cells?.[0].offsetY, V.elemOffsetY - 0.873);
  assert.ok(scene.overlays.some(o => o.kind === 'linkedNodeFlash'));
});

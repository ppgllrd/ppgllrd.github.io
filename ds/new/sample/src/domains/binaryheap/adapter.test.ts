import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { CORE_THEMES } from '../../core/themes';
import { BinaryHeapSceneCompiler } from './adapter';
import { BinaryHeapLayout } from './layout';
import { EMPTY_HEAP, SnapshotRecorder, heapModel, heapSnapshots } from './model';

test('tree, array and mapping scenes compile at every transition', () => {
  const model = heapModel(EMPTY_HEAP), rec = new SnapshotRecorder();
  model.buildHeap([9, 3, 8, 1, 5], rec);
  model.visualizeArrayMapping(rec);
  model.extractMin(rec);
  const opts = { showIndices: true, showNulls: true };
  const snaps = heapSnapshots(rec).map(s => ({ ...s, resolved: BinaryHeapLayout.resolve(s, opts) }));
  for (let i = 0; i < snaps.length; i++) for (const theme of [CORE_THEMES.light, CORE_THEMES.dark]) {
    const scene = BinaryHeapSceneCompiler.compile({
      snapA: snaps[i], snapB: snaps[i + 1] ?? null, t: 0.5, rawMorphProgress: 0.5,
      playbackState: 'MORPH', theme, viewOpts: opts, hoveredRecordId: null, dimGroupIds: null
    });
    assert.ok(scene.records.every(record => Number.isFinite(record.x) && Number.isFinite(record.y)));
    if (snaps[i].state.length) assert.ok(scene.records.some(record => record.id.startsWith('tree:')));
  }
  const finalLayout = snaps.find(s => s.state.length === 5)!.resolved;
  assert.equal(finalLayout.nodes.find(n => n.index === 0)?.y, 50);
  assert.equal(finalLayout.arrayY, 329);
});

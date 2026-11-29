import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { CORE_THEMES } from '../../core/themes';
import { ArrayListSceneCompiler, interpolateArrayListMeta } from './adapter';
import { ArrayListLayout } from './layout';
import { ArrayListModel, ArrayListState, ArraySnapshotRecorder } from './model';

test('reallocation interpolates cell origins and the elements pointer', () => {
  const state = new ArrayListState([1], 1);
  const recorder = new ArraySnapshotRecorder(state);
  new ArrayListModel(state).append(2, recorder);
  const before = recorder.snapshots.find(s => s.meta.arrayPointerId === 'old0' && !s.meta.redElements)!;
  const after = recorder.snapshots.find(s => s.meta.redElements)!;
  const a = ArrayListLayout.resolve(before, {});
  const b = ArrayListLayout.resolve(after, {});
  const middle = interpolateArrayListMeta(a, b, 0.5);
  assert.equal(middle.arrayPtrTipY, (125 + 335) / 2 + 29);
  assert.ok(middle.cells.some(cell => cell.id === 'new0'));
  for (const theme of [CORE_THEMES.light, CORE_THEMES.dark]) {
    const scene = ArrayListSceneCompiler.compile({
      snapA: { ...before, resolved: a }, snapB: { ...after, resolved: b }, t: 0.5,
      rawMorphProgress: 0.5, playbackState: 'MORPH', theme, viewOpts: {}, hoveredRecordId: null, dimGroupIds: null
    });
    assert.ok(scene.connectors.some(c => c.id === 'elements-arrow'));
    assert.ok(scene.records.some(r => r.cells?.some(c => c.fill === theme.ARRAY_UNUSED_BG)));
  }
});

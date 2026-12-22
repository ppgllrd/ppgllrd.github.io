import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { CORE_THEMES } from '../../core/themes';
import { TableSceneCompiler } from './adapter';
import { TableLayout } from './layout';
import { emptyTable, tableModel, type DeleteMode, type TableKind } from './model';

for (const mode of ['rehashCluster', 'backward'] as DeleteMode[]) {
  test(`linear probing repairs a wrapping cluster with ${mode}`, () => {
    const model = tableModel(emptyTable('linearprobing', 7, 0.9));
    for (const key of ['6', '13', '20', '27']) model.insert(key);
    assert.deepEqual(model.result().table, ['13', '20', '27', null, null, null, '6']);
    model.delete('6', mode);
    if (mode === 'backward') {
      const step = model.snapshots.find(s => s.meta.shiftArrow);
      assert.ok(step);
      const scene = TableSceneCompiler.compile({ snapA: { ...step, resolved: TableLayout.resolve(step, {}) }, snapB: null, t: 1,
        rawMorphProgress: 1, playbackState: 'IDLE', theme: CORE_THEMES.light, viewOpts: {}, hoveredRecordId: null, dimGroupIds: null });
      assert.ok(scene.connectors.some(connector => connector.id === 'shift'));
      const index = model.snapshots.findIndex(s => s.meta.flyingMove);
      assert.ok(index > 0);
      const a = model.snapshots[index - 1], b = model.snapshots[index];
      const moving = TableSceneCompiler.compile({
        snapA: { ...a, resolved: TableLayout.resolve(a, {}) }, snapB: { ...b, resolved: TableLayout.resolve(b, {}) },
        t: 0.5, rawMorphProgress: 0.5, playbackState: 'MORPH', theme: CORE_THEMES.light,
        viewOpts: {}, hoveredRecordId: null, dimGroupIds: null
      });
      assert.ok(moving.records.find(record => record.id === `value:${b.meta.flyingMove!.key}`)!.y > 79);
      assert.ok(!moving.connectors.some(connector => connector.id === `ref:${b.meta.flyingMove!.key}`));
    }
    assert.equal(model.search('6'), false);
    for (const key of ['13', '20', '27']) assert.equal(model.search(key), true);
    assert.equal(model.result().size, 3);
    model.insert('13');
    assert.equal(model.result().size, 3);
  });
}

for (const kind of ['linearprobing', 'separatechaining'] as TableKind[]) {
  test(`${kind} rehash preserves keys and produces compilable snapshots`, () => {
    const model = tableModel(emptyTable(kind, 5, 0.5));
    for (const key of ['A', 'F', 'K', 'P']) model.insert(key);
    const state = model.result();
    assert.equal(state.capacity, 11);
    assert.equal(state.size, 4);
    const restored = tableModel(state);
    for (const key of ['A', 'F', 'K', 'P']) assert.equal(restored.search(key), true);
    restored.delete('F', 'backward');
    assert.equal(restored.search('F'), false);
    assert.equal(restored.search('K'), true);
    assert.ok(model.snapshots.some(s => s.meta.rehashMode));
    const flyingIndex = model.snapshots.findIndex(s => s.meta.flyingNode);
    const compile = (step: typeof model.snapshots[number]) => TableSceneCompiler.compile({
      snapA: { ...step, resolved: TableLayout.resolve(step, {}) }, snapB: null, t: 1,
      rawMorphProgress: 1, playbackState: 'IDLE', theme: CORE_THEMES.light, viewOpts: {}, hoveredRecordId: null, dimGroupIds: null
    });
    const before = compile(model.snapshots[flyingIndex - 1]), after = compile(model.snapshots[flyingIndex]);
    const flying = model.snapshots[flyingIndex].meta.flyingNode!;
    const id = kind === 'linearprobing' ? `value:${flying.key}` : `node:${flying.id}`;
    assert.ok(before.records.some(record => record.id === id));
    assert.ok(after.records.some(record => record.id === id));
    for (const step of model.snapshots) {
      const resolved = TableLayout.resolve(step, {});
      const bounds = TableLayout.getBounds(resolved, {});
      assert.ok(bounds.maxX > bounds.minX);
      for (const theme of Object.values(CORE_THEMES)) {
        const scene = TableSceneCompiler.compile({ snapA: { ...step, resolved }, snapB: null, t: 1,
          rawMorphProgress: 1, playbackState: 'IDLE', theme, viewOpts: {}, hoveredRecordId: null, dimGroupIds: null });
        assert.ok(scene.records.length > 0);
      }
    }
  });
}

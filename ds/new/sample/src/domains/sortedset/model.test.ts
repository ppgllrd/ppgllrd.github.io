import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { CORE_THEMES } from '../../core/themes';
import { SetSceneCompiler } from './adapter';
import { SetLayout } from './layout';
import { initialSet, setModel, type SetKind, type SetOperation } from './model';

for (const kind of ['sortedarrayset', 'sortedlinkedset'] as SetKind[]) {
  test(`${kind} maintains sorted unique values and traces lookups and updates`, () => {
    const model = setModel(initialSet(kind, [1, 5, 9], 3));
    model.insert(3); model.insert(5);
    assert.deepEqual(model.result().items.map(i => i.value), [1, 3, 5, 9]);
    if (kind === 'sortedarrayset') assert.equal(model.result().capacity, 6);
    assert.equal(model.contains(3), true);
    assert.equal(model.contains(4), false);
    model.delete(1); model.delete(9); model.delete(100); model.iterate();
    assert.deepEqual(model.result().items.map(i => i.value), [3, 5]);
    assert.ok(model.snapshots.some(s => kind === 'sortedarrayset' ? s.meta.array?.flashRefDots?.length : s.text.includes('selected to be updated')));
    assert.ok(model.snapshots.some(s => kind === 'sortedarrayset' ? s.meta.array?.redReferenceCells?.length : s.text.includes('now references')));
    for (const step of model.snapshots) for (const theme of Object.values(CORE_THEMES)) {
      const scene = SetSceneCompiler.compile({ snapA: { ...step, resolved: SetLayout.resolve(step, {}) }, snapB: null, t: 1,
        rawMorphProgress: 1, playbackState: 'IDLE', theme, viewOpts: {}, hoveredRecordId: null, dimGroupIds: null });
      assert.ok(scene.records.length > 0);
    }
  });
  for (const [operation, expected] of [
    ['union', [1, 2, 3, 5, 6]], ['intersection', [3, 5]], ['difference', [1]]
  ] as [SetOperation, number[]][]) {
    test(`${kind} ${operation} merges sorted sets`, () => {
      const model = setModel(initialSet(kind, [1, 3, 5]));
      model.merge(operation, [6, 3, 2, 5, 3]);
      assert.deepEqual(model.result().items.map(i => i.value), expected);
      assert.ok(model.snapshots.some(s => kind === 'sortedarrayset' ? s.meta.array?.customObjects : s.meta.linked?.hideMainStruct));
      const empty = setModel(initialSet(kind)); empty.merge(operation, []);
      assert.deepEqual(empty.result().items, []);
    });
  }

}

test('array set preserves binary search, reallocation and clear phases', () => {
  const model = setModel(initialSet('sortedarrayset', [1, 5], 2));
  model.insert(3);
  assert.ok(model.snapshots.some(s => s.meta.array?.finder && s.meta.array.searchBoxes?.length));
  assert.ok(model.snapshots.some(s => s.meta.array?.cells?.some(cell => cell.id.startsWith('old'))));
  const before = model.snapshots.length;
  model.clear();
  assert.ok(model.snapshots.slice(before).some(s => s.meta.array?.crossObjectIds?.length));
  assert.deepEqual(model.result().items, []);
});

test('array reallocation interpolates renamed cells from their original positions', () => {
  const model = setModel(initialSet('sortedarrayset', [1, 5], 2));
  model.insert(3);
  const index = model.snapshots.findIndex(step => step.meta.array?.cells?.some(cell => cell.id === 'old0'));
  assert.ok(index > 0);
  const a = model.snapshots[index - 1], b = model.snapshots[index];
  const scene = SetSceneCompiler.compile({
    snapA: { ...a, resolved: SetLayout.resolve(a, {}) }, snapB: { ...b, resolved: SetLayout.resolve(b, {}) },
    t: 0.5, rawMorphProgress: 0.5, playbackState: 'MORPH', theme: CORE_THEMES.light,
    viewOpts: {}, hoveredRecordId: null, dimGroupIds: null
  });

  test('array values use the original compact font for long numbers', () => {
    const model = setModel(initialSet('sortedarrayset', [12345]));
    const step = model.snapshots[0];
    const scene = SetSceneCompiler.compile({ snapA: { ...step, resolved: SetLayout.resolve(step, {}) },
      snapB: null, t: 1, rawMorphProgress: 1, playbackState: 'IDLE', theme: CORE_THEMES.light,
      viewOpts: {}, hoveredRecordId: null, dimGroupIds: null });
    assert.match(scene.records.find(record => record.id === 'cell:c0')!.cells![1].font!, /^700 15px/);
  });
  assert.equal(scene.records.find(record => record.id === 'cell:old0')?.y, 142.5);
});

test('array set transitions compile throughout mixed operations', () => {
  const model = setModel(initialSet('sortedarrayset', [1, 5], 2));
  model.insert(3);
  model.delete(1);
  model.iterate();
  model.merge('union', [2, 4]);
  model.clear();
  for (let i = 1; i < model.snapshots.length; i++) {
    const a = model.snapshots[i - 1], b = model.snapshots[i];
    for (const theme of Object.values(CORE_THEMES)) {
      const scene = SetSceneCompiler.compile({
        snapA: { ...a, resolved: SetLayout.resolve(a, {}) }, snapB: { ...b, resolved: SetLayout.resolve(b, {}) },
        t: 0.5, rawMorphProgress: 0.5, playbackState: 'MORPH', theme,
        viewOpts: {}, hoveredRecordId: null, dimGroupIds: null
      });
      assert.ok(scene.records.every(record => Number.isFinite(record.x) && Number.isFinite(record.y)));
      assert.ok(scene.connectors.every(connector => [connector.x1, connector.y1, connector.x2, connector.y2].every(Number.isFinite)));
    }
  }
});

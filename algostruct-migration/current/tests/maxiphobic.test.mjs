import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const AlgoStruct = loadAlgoStruct([
  'apps/maxiphobic/model.js',
  'apps/maxiphobic/layout.js',
  'apps/maxiphobic/adapter.js'
]);
const { TraceRecorder, CORE_THEMES } = AlgoStruct.core;
const {
  MaxNode,
  TreeUtils,
  MaxiphobicHeapModel,
  MaxiphobicLayout,
  MaxiphobicSceneCompiler,
  makeMaxiState,
  emptyMaxiMeta
} = AlgoStruct.domains.maxiphobic;

test('MaxiphobicHeapModel maintains min-heap property and subtree weights across inserts', () => {
  const model = new MaxiphobicHeapModel(null);
  const rec = new TraceRecorder(makeMaxiState([], [], null), emptyMaxiMeta());
  for (const v of [40, 15, 30, 8, 22, 5, 19]) {
    model.insert(v, rec);
    assert.ok(TreeUtils.isValidMaxiphobicHeap(model.root));
  }
  assert.equal(model.root?.val, 5);
  assert.equal(model.root?.weight, 7);
});

test('Maxiphobic merge places heaviest candidate left and emits intermediate merge steps', () => {
  const model = new MaxiphobicHeapModel(null);
  const silent = { emit() {} };
  for (const v of [10, 20, 30, 40]) model.insert(v, silent);
  const h1 = model.root; // weight 4

  const h2Model = new MaxiphobicHeapModel(null);
  for (const v of [15, 25, 35, 45, 50]) h2Model.insert(v, silent);
  const h2 = h2Model.root; // weight 5 (heaviest of H1.L, H1.R, H2)

  const rec = new TraceRecorder(makeMaxiState([h1, h2], [0, 0], null), emptyMaxiMeta());
  const merged = model.mergeWithSteps(h1, h2, rec, {
    tree2Ids: TreeUtils.collectIds(h2),
    statsRoot: null
  });

  assert.equal(merged.val, 10);
  assert.equal(merged.weight, 9);
  assert.equal(merged.left?.val, 15);
  assert.equal(merged.left?.weight, 5);
  assert.ok(TreeUtils.isValidMaxiphobicHeap(merged));

  // Should emit unassigned dashed states, slotLabels, weightHighlights, and empty slots
  assert.ok(rec.snapshots.some(s => s.meta.slotLabels.size > 0));
  assert.ok(rec.snapshots.some(s => s.meta.weightHighlights.size > 0));
  assert.ok(
    rec.snapshots.some(s =>
      s.state.roots.some(r => Boolean(r.unassignedLeft || r.unassignedRight))
    )
  );
  assert.ok(rec.snapshots.some(s => s.state.roots.some(r => Boolean(r.isEmptySlot))));
});

test('MaxiphobicHeapModel minimum and deleteMin preserve heap invariant until empty', () => {
  const model = new MaxiphobicHeapModel(null);
  const silent = { emit() {} };
  const input = [25, 10, 42, 3, 18, 7, 31];
  for (const v of input) model.insert(v, silent);

  const minRec = new TraceRecorder(makeMaxiState([model.root], [0], model.root), emptyMaxiMeta());
  assert.equal(model.minimum(minRec), 3);
  assert.ok(minRec.snapshots.some(s => s.meta.highlights.get(model.root.id) === 'MINIMUM'));

  const extracted = [];
  while (model.root) {
    const rec = new TraceRecorder(makeMaxiState([model.root], [0], model.root), emptyMaxiMeta());
    const min = model.deleteMin(rec);
    assert.notEqual(min, null);
    extracted.push(min);
    assert.ok(TreeUtils.isValidMaxiphobicHeap(model.root));
  }

  assert.deepEqual(extracted, [...input].sort((a, b) => a - b));
  const emptyRec = new TraceRecorder(makeMaxiState([], [], null), emptyMaxiMeta());
  assert.equal(model.deleteMin(emptyRec), null);
});

test('MaxiphobicLayout multi-root focus bounds and MaxiphobicSceneCompiler Circle & Struct views work', () => {
  const a = new MaxNode(5, new MaxNode(12), new MaxNode(18));
  const b = new MaxNode(9, new MaxNode(20), null);
  const empty = TreeUtils.createEmptySlot('empty_test');

  const state = makeMaxiState([a, b, empty], [0, 0, 1], a);
  const meta = emptyMaxiMeta({
    tree2Ids: TreeUtils.collectIds(b),
    weightHighlights: new Set([a.left.id]),
    slotLabels: new Map([[empty.id, 'R (empty)']]),
    focusIndices: [0, 1],
    shouldFit: true
  });

  // Circle View
  const circleResolved = MaxiphobicLayout.resolve({ state, meta }, { structView: false });
  const fullBounds = MaxiphobicLayout.getBounds(circleResolved, { structView: false }, { state, meta });
  const focusBounds = MaxiphobicLayout.getFocusBounds(circleResolved, { structView: false }, { state, meta });
  assert.ok(focusBounds.hasNodes);
  assert.ok(focusBounds.maxX <= fullBounds.maxX);
  assert.equal(focusBounds.centerVertically, true);

  const mergeMeta = emptyMaxiMeta({ shouldFit: false });
  const mergeBounds = MaxiphobicLayout.getBounds(circleResolved, { structView: false }, { state, meta: mergeMeta });
  assert.equal(mergeBounds.centerVertically, false);

  const circleScene = MaxiphobicSceneCompiler.compile({
    snapA: { state, meta, resolved: circleResolved },
    snapB: null,
    t: 0,
    rawMorphProgress: 0,
    playbackState: 'IDLE',
    theme: CORE_THEMES.light,
    viewOpts: { structView: false, showNulls: true },
    hoveredRecordId: null
  });

  assert.ok(circleScene.records.some(r => r.shape === 'emptySlot' && r.topTag?.text === 'R (empty)'));
  assert.ok(circleScene.records.some(r => r.shape === 'circle' && r.badges?.length === 1));
  assert.ok(circleScene.backConnectors.some(c => c.route === 'nullTick'));

  // Implementation Struct View
  const structResolved = MaxiphobicLayout.resolve({ state, meta }, { structView: true });
  const structScene = MaxiphobicSceneCompiler.compile({
    snapA: { state, meta, resolved: structResolved },
    snapB: null,
    t: 0,
    rawMorphProgress: 0,
    playbackState: 'IDLE',
    theme: CORE_THEMES.light,
    viewOpts: { structView: true, showNulls: true },
    hoveredRecordId: null
  });

  assert.equal(structScene.pointers.length, 2); // H1 and H2 root pointer boxes
  assert.ok(structScene.records.some(r => r.shape === 'cells' && r.cells.length === 5)); // ext val + 4 cells
  assert.ok(structScene.records.some(r => r.entityId === 'empty_test' && r.leftLabel?.text === 'R'));
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const AlgoStruct = loadAlgoStruct([
  'apps/leftist/model.js',
  'apps/leftist/layout.js',
  'apps/leftist/adapter.js'
]);
const { TraceRecorder, CORE_THEMES } = AlgoStruct.core;
const {
  LeftistNode,
  TreeUtils,
  WBLTHeapModel,
  LeftistLayout,
  LeftistSceneCompiler,
  makeLeftistState,
  emptyLeftistMeta
} = AlgoStruct.domains.leftist;

test('WBLTHeapModel maintains min-heap and weight-biased leftist properties across inserts', () => {
  const model = new WBLTHeapModel(null);
  const rec = new TraceRecorder(makeLeftistState([], [], null), emptyLeftistMeta());
  for (const v of [35, 22, 28, 10, 15, 4]) {
    model.insert(v, rec);
    assert.ok(TreeUtils.isValidLeftistHeap(model.root));
  }
  assert.equal(model.root?.val, 4);
  assert.equal(model.root?.weight, 6);
});

test('WBLTHeapModel merge emits right-spine descent, violationNull, swapNodeIds, and empty slots', () => {
  const m1 = new WBLTHeapModel(null);
  const silent = { emit() {} };
  for (const v of [4, 15, 10]) m1.insert(v, silent);

  const m2 = new WBLTHeapModel(null);
  for (const v of [5, 12, 20, 25]) m2.insert(v, silent);

  const rec = new TraceRecorder(makeLeftistState([m1.root, m2.root], [0, 0], null), emptyLeftistMeta());
  const merged = m1.mergeWithSteps(m1.root, m2.root, rec, {
    tree2Ids: TreeUtils.collectIds(m2.root),
    statsRoot: null
  });

  assert.equal(merged.val, 4);
  assert.equal(merged.weight, 7);
  assert.ok(TreeUtils.isValidLeftistHeap(merged));
  assert.ok(rec.snapshots.some(s => s.meta.slotLabels.size > 0));
  assert.ok(rec.snapshots.some(s => s.state.roots.some(r => Boolean(r.unassignedRight))));
  assert.ok(rec.snapshots.some(s => s.state.roots.some(r => Boolean(r.isEmptySlot))));
  assert.ok(rec.snapshots.some(s => s.meta.swapNodeIds.size > 0));
});

test('WBLTHeapModel minimum and deleteMin preserve leftist invariant until empty', () => {
  const model = new WBLTHeapModel(null);
  const silent = { emit() {} };
  const input = [28, 4, 15, 10, 22, 35];
  for (const v of input) model.insert(v, silent);

  const minRec = new TraceRecorder(makeLeftistState([model.root], [0], model.root), emptyLeftistMeta());
  assert.equal(model.minimum(minRec), 4);
  assert.ok(minRec.snapshots.some(s => s.meta.highlights.get(model.root.id) === 'MINIMUM'));

  const extracted = [];
  while (model.root) {
    const rec = new TraceRecorder(makeLeftistState([model.root], [0], model.root), emptyLeftistMeta());
    const min = model.deleteMin(rec);
    assert.notEqual(min, null);
    extracted.push(min);
    assert.ok(TreeUtils.isValidLeftistHeap(model.root));
  }

  assert.deepEqual(extracted, [...input].sort((a, b) => a - b));
  const emptyRec = new TraceRecorder(makeLeftistState([], [], null), emptyLeftistMeta());
  assert.equal(model.deleteMin(emptyRec), null);
});

test('LeftistLayout and LeftistSceneCompiler render Circle & Struct views, swap arcs, and violation nulls cleanly', () => {
  const rightChild = new LeftistNode(18, new LeftistNode(24), new LeftistNode(30));
  const rootNode = new LeftistNode(5, null, rightChild);
  const empty = TreeUtils.createEmptySlot('empty_test');

  const state = makeLeftistState([rootNode, empty], [0, 1], rootNode);
  const meta = emptyLeftistMeta({
    weightHighlights: new Set([rightChild.id]),
    swapNodeIds: new Set([rootNode.id]),
    violationNull: { nodeId: rootNode.id, side: 'L' },
    slotLabels: new Map([[empty.id, 'Other']])
  });

  const circleResolved = LeftistLayout.resolve({ state, meta }, { structView: false });
  const circleScene = LeftistSceneCompiler.compile({
    snapA: { state, meta, resolved: circleResolved },
    snapB: null,
    t: 0,
    rawMorphProgress: 0,
    playbackState: 'IDLE',
    theme: CORE_THEMES.light,
    viewOpts: { structView: false, showNulls: true },
    hoveredRecordId: null
  });

  assert.ok(circleScene.records.some(r => r.shape === 'emptySlot' && r.topTag?.text === 'Other'));
  assert.ok(circleScene.records.some(r => r.shape === 'circle' && r.badges?.length === 1));
  assert.ok(circleScene.connectors.some(c => c.route === 'doubleQuadArc'));
  assert.ok(circleScene.overlays.some(o => o.kind === 'pill' && o.text === 'null (w=0)'));

  const structResolved = LeftistLayout.resolve({ state, meta }, { structView: true });
  const structScene = LeftistSceneCompiler.compile({
    snapA: { state, meta, resolved: structResolved },
    snapB: null,
    t: 0,
    rawMorphProgress: 0,
    playbackState: 'IDLE',
    theme: CORE_THEMES.dark,
    viewOpts: { structView: true, showNulls: true },
    hoveredRecordId: null
  });

  assert.equal(structScene.pointers.length, 1);
  assert.ok(structScene.records.some(r => r.shape === 'cells' && r.cells.length === 5));
  assert.ok(structScene.records.some(r => r.entityId === 'empty_test' && r.leftLabel?.text === 'Other'));
  const swapArc = structScene.connectors.find(c => c.route === 'doubleQuadArc');
  assert.ok(swapArc);
  const violationPill = structScene.overlays.find(o => o.kind === 'pill' && o.text === 'null (w=0)');
  assert.ok(violationPill);
  const rootPos = structResolved.layout.get(rootNode.id);
  const swapBottomY = rootPos.y + swapArc.halfH + swapArc.offsetY + 13 / 2;
  assert.ok(
    violationPill.y - violationPill.h / 2 > swapBottomY,
    `Struct violation pill (${violationPill.y}) must sit cleanly below swap arc (${swapBottomY})`
  );
  assert.equal(
    structScene.connectors.some(c => c.route === 'nullTick') ||
      (structScene.backConnectors || []).some(c => c.route === 'nullTick'),
    false,
    'Struct view violation must not render inverted-T nullTick'
  );
  assert.ok(
    structScene.dots.some(
      d => d.color === CORE_THEMES.dark.DELETE && d.r === AlgoStruct.core.VISUAL_STANDARD.tree.structActiveDotR
    ),
    'Struct view violation must render red active dot inside pointer box'
  );
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const AlgoStruct = loadAlgoStruct([
  'apps/clinkedlist/model.js',
  'apps/clinkedlist/layout.js',
  'apps/clinkedlist/adapter.js'
]);

const { CORE_THEMES } = AlgoStruct.core;
const { clinkedlist } = AlgoStruct.domains;

function wrapSnaps(snapshots) {
  return snapshots.map(meta => ({
    state: meta.statsItems,
    meta,
    text: meta.text,
    pause: meta.pause ? 0.72 : 0,
    visualOnly: meta.visualOnly,
    keepStatus: meta.keepStatus,
    resolved: clinkedlist.layout.resolve({ meta })
  }));
}

function makeModel(values, resetId = false) {
  if (resetId) clinkedlist.ListNode.nextId = 0;
  const model = new clinkedlist.LinkedList();
  model.items = Object.freeze(values.map(v => new clinkedlist.ListNode(v)));
  return model;
}

test('CLinkedListLayout resolves nodes, pnode, ptrs, bounds, and legend-safe camera framing', () => {
  const model = makeModel([10, 20], true);
  const rec = new clinkedlist.SnapshotRecorder(model.items);
  const nodes = model.buildBaseNodes(model.items);
  rec.emit('idle', nodes, {
    pnode: { x: 260, y: 78, target: nodes[0].id, state: 'initialized' },
    ptrs: [{ label: 'p_current', target: nodes[1].id, x: 484, y: 48, state: 'initialized' }]
  });

  const resolved = clinkedlist.layout.resolve({ meta: rec.snapshots[0] });
  assert.equal(resolved.scene.nodes.length, 2);
  assert.equal(resolved.scene.pnode.target, nodes[0].id);
  assert.equal(resolved.scene.ptrs[0].label, 'p_current');
  assert.equal(resolved.bounds.hasNodes, true);

  // Legend clearance check on desktop viewport (>= 880px): minX projected to screen >= 248px
  const camDesktop = AlgoStruct.core.computeFittedCamera(clinkedlist.layout, resolved.bounds, 1440, 900);
  assert.ok(camDesktop.scale > 0.2 && camDesktop.scale <= 1.25);
  assert.ok(resolved.bounds.minX * camDesktop.scale + camDesktop.x >= 247.9);

  const defCam = AlgoStruct.core.computeDefaultCamera(clinkedlist.layout, 1440, 900);
  assert.ok(defCam.scale > 0.2 && defCam.scale <= 1.25);
});

test('CLinkedListSceneCompiler emits declarative primitives for struct, nodes, prepend, delete detour, clear dangling, and hover', () => {
  // 1. Multi-node base scene: p_list, 3-row struct, nodes, polyline p_last arrow, hover & tooltip
  const model2 = makeModel([11, 22, 33], true);
  const baseRec = new clinkedlist.SnapshotRecorder(model2.items);
  baseRec.emit('idle', model2.buildBaseNodes(model2.items));
  const baseSnap = wrapSnaps(baseRec.snapshots)[0];

  const compiledBase = clinkedlist.sceneCompiler.compile({
    snapA: baseSnap,
    snapB: null,
    t: 0,
    theme: CORE_THEMES.light,
    hoveredRecordId: 'node:0'
  });

  assert.equal(compiledBase.drawWorld, undefined);
  assert.ok(compiledBase.pointers.some(p => p.id === 'ptr:p_list' && p.label === 'p_list'));
  assert.ok(compiledBase.connectors.some(c => c.id === 'ptr:p_list:arrow'));
  assert.ok(compiledBase.records.some(r => r.id === 'struct:first'));
  assert.ok(compiledBase.records.some(r => r.id === 'struct:last'));
  assert.ok(compiledBase.records.some(r => r.id === 'struct:size' && r.cells[0].text === '3'));

  const lastArrow = compiledBase.connectors.find(c => c.id === 'struct:last:arrow');
  assert.ok(lastArrow);
  assert.equal(lastArrow.route, 'polyline');
  assert.equal(lastArrow.points.length, 3);
  assert.equal(lastArrow.showHead, true);

  const hoveredNode = compiledBase.records.find(r => r.id === 'node:0');
  assert.ok(hoveredNode);
  assert.equal(hoveredNode.ringColor, CORE_THEMES.light.RING_FOCUS);
  assert.equal(hoveredNode.headerLabel.text, '0');
  assert.equal(hoveredNode.tooltip.text, 'Index: 0 | Value: 11 | p_next -> 22');

  // 2. Single-node list uses straight p_last arrow
  const singleModel = makeModel([7]);
  const singleRec = new clinkedlist.SnapshotRecorder(singleModel.items);
  singleRec.emit('idle', singleModel.buildBaseNodes(singleModel.items));
  const compiledSingle = clinkedlist.sceneCompiler.compile({
    snapA: wrapSnaps(singleRec.snapshots)[0],
    snapB: null,
    t: 0,
    theme: CORE_THEMES.dark,
    hoveredRecordId: null
  });
  assert.equal(compiledSingle.connectors.find(c => c.id === 'struct:last:arrow').route, 'straight');

  // 3. Prepend emits p_node, boxFlash (flashNew), circleFlash (flashPNext), and cross (flashPNodeCross)
  const recPrepend = new clinkedlist.SnapshotRecorder(model2.items);
  model2.prepend(5, recPrepend);
  const prependSnaps = wrapSnaps(recPrepend.snapshots);

  const allocSnap = prependSnaps.find(s => s.meta.nodes.some(n => n.flashNew));
  const compiledAlloc = clinkedlist.sceneCompiler.compile({
    snapA: allocSnap,
    snapB: null,
    t: 0,
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  assert.ok(compiledAlloc.pointers.some(p => p.id === 'ptr:p_node' && p.label === 'p_node'));
  assert.ok(compiledAlloc.connectors.some(c => c.id === 'ptr:p_node:arrow'));
  assert.ok(compiledAlloc.overlays.some(o => o.kind === 'boxFlash'));
  assert.equal(compiledAlloc.animated, true);

  const crossPNodeSnap = prependSnaps.find(s => s.meta.flashPNodeCross);
  const compiledPNodeCross = clinkedlist.sceneCompiler.compile({
    snapA: crossPNodeSnap,
    snapB: null,
    t: 0,
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  assert.ok(compiledPNodeCross.overlays.some(o => o.id === 'cross:pnode' && o.kind === 'cross'));
  assert.equal(compiledPNodeCross.animated, true);

  // 4. Delete middle node emits detour link & smoothly interpolates detourAmount
  const recDelete = new clinkedlist.SnapshotRecorder(model2.items);
  model2.deleteAt(1, recDelete);
  const deleteSnaps = wrapSnaps(recDelete.snapshots);

  const detourIdx = deleteSnaps.findIndex(s => s.meta.nodes.some(n => n.detourNext && (n.detourAmount ?? 1) > 0.5));
  assert.ok(detourIdx > 0);
  const midDetour = clinkedlist.sceneCompiler.compile({
    snapA: deleteSnaps[detourIdx - 1],
    snapB: deleteSnaps[detourIdx],
    t: 0.5,
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  const detourConn = midDetour.connectors.find(c => c.route === 'detour');
  assert.ok(detourConn);
  assert.ok(detourConn.amount > 0 && detourConn.amount <= 1);
  assert.ok(midDetour.pointers.some(p => p.label === 'p_previous'));
  assert.ok(midDetour.pointers.some(p => p.label === 'p_current'));

  const auxCrossSnap = deleteSnaps.find(s => s.meta.flashAuxCross);
  const compiledAuxCross = clinkedlist.sceneCompiler.compile({
    snapA: auxCrossSnap,
    snapB: null,
    t: 0,
    theme: CORE_THEMES.dark,
    hoveredRecordId: null
  });
  assert.ok(compiledAuxCross.overlays.some(o => o.id === 'cross:aux:p_current' && o.kind === 'cross'));

  // 5. Clear emits dangling dashed arrows for p_first, p_last, and p_delete, plus flashPtrCross
  const clearModel = makeModel([1, 2]);
  const recClear = new clinkedlist.SnapshotRecorder(clearModel.items);
  clearModel.clear(recClear);
  const clearSnaps = wrapSnaps(recClear.snapshots);

  const bothDanglingSnap = clearSnaps.find(s => s.meta.firstDangling && s.meta.lastDangling);
  const compiledDangling = clinkedlist.sceneCompiler.compile({
    snapA: bothDanglingSnap,
    snapB: null,
    t: 0,
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  assert.equal(compiledDangling.connectors.find(c => c.id === 'struct:first:arrow')?.dashed, true);
  assert.equal(compiledDangling.connectors.find(c => c.id === 'struct:last:arrow')?.dashed, true);
  assert.equal(compiledDangling.connectors.find(c => c.id === 'ptr:p_delete:arrow')?.dashed, true);

  const ptrCrossSnap = clearSnaps.find(s => (s.meta.flashPtrCross || []).length > 0);
  const compiledPtrCross = clinkedlist.sceneCompiler.compile({
    snapA: ptrCrossSnap,
    snapB: null,
    t: 0,
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  assert.ok(compiledPtrCross.overlays.some(o => o.id === 'cross:ptr:p_delete' && o.kind === 'cross'));
});

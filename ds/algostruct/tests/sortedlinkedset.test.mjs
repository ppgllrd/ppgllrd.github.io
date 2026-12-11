import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const AlgoStruct = loadAlgoStruct([
  'apps/sortedlinkedset/model.js',
  'apps/sortedlinkedset/layout.js',
  'apps/sortedlinkedset/adapter.js'
]);

const { CORE_THEMES } = AlgoStruct.core;
const domain = AlgoStruct.domains.sortedlinkedset;

function wrapSnaps(scenes) {
  return scenes.map(meta => ({
    state: null,
    meta,
    text: meta.text,
    pause: meta.pause,
    visualOnly: meta.visualOnly,
    keepStatus: true,
    resolved: domain.layout.resolve({ meta })
  }));
}

test('SortedLinkedSet model handles insert, delete, contains, iterate, clear, set ops, and validation', () => {
  // Insert keeps sorted unique order
  const m1 = domain.createModel({ values: [], ids: [], nextId: 0 });
  m1.input = '9, 2, 5, 2, 7';
  m1.insert();
  const r1 = m1.result();
  assert.equal(r1.error, null);
  assert.equal(r1.changed, true);
  assert.deepEqual(r1.state.values, [2, 5, 7, 9]);
  assert.equal(r1.state.ids.length, 4);
  assert.ok(r1.scenes.some(s => s.finder && (s.nodes || []).some(n => n.flashNew)));

  // Contains found & not found
  const m2 = domain.createModel(r1.state);
  m2.input = '5';
  m2.contains();
  assert.equal(m2.result().changed, false);
  assert.match(m2.result().log, /true/i);

  const m2b = domain.createModel(r1.state);
  m2b.input = '6';
  m2b.contains();
  assert.match(m2b.result().log, /false/i);

  // Minimum (O(1) via set.first) and Maximum (O(n) traversal via current pointer)
  const mMin = domain.createModel(r1.state);
  assert.equal(mMin.minimum(), 2);
  assert.equal(mMin.result().changed, false);
  assert.equal(mMin.result().log, 'Minimum -> 2');
  assert.ok(mMin.result().scenes.some(s => s.flashFirst && (s.greenRefs || []).includes('first')));

  const mMax = domain.createModel(r1.state);
  assert.equal(mMax.maximum(), 9);
  assert.equal(mMax.result().changed, false);
  assert.equal(mMax.result().log, 'Maximum -> 9');
  assert.ok(mMax.result().scenes.some(s => (s.localVars || []).some(v => v.label === 'current' && v.target === 3)));
  assert.ok(mMax.result().scenes.some(s => (s.localVars || []).some(v => v.label === 'current' && v.cross)));

  // Compile mid-traversal maximum scene cleanly
  const maxSnaps = wrapSnaps(mMax.result().scenes);
  const curIdx = maxSnaps.findIndex(s => (s.meta.localVars || []).some(v => v.label === 'current' && v.target === 1));
  assert.ok(curIdx > 0);
  const compiledMaxMid = domain.sceneCompiler.compile({
    snapA: maxSnaps[curIdx],
    snapB: maxSnaps[curIdx + 1],
    t: 0.5,
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  assert.ok(compiledMaxMid.pointers.some(p => p.id === 'ptr:var:current'));

  // Empty set minimum / maximum return null
  const mEmptyMin = domain.createModel({ values: [], ids: [], nextId: 0 });
  assert.equal(mEmptyMin.minimum(), null);
  const mEmptyMax = domain.createModel({ values: [], ids: [], nextId: 0 });
  assert.equal(mEmptyMax.maximum(), null);

  // Delete middle & missing
  const m3 = domain.createModel(r1.state);
  m3.input = '5, 99';
  m3.del();
  const r3 = m3.result();
  assert.equal(r3.changed, true);
  assert.deepEqual(r3.state.values, [2, 7, 9]);
  assert.ok(r3.scenes.some(s => (s.nodes || []).some(n => n.detourNext)));

  // Iterate
  const m4 = domain.createModel(r3.state);
  m4.iterate();
  const r4 = m4.result();
  assert.equal(r4.changed, false);
  assert.ok(r4.scenes.some(s => s.iterator));
  assert.equal(r4.log, 'Iterate (3 items)');
  for (const v of [2, 7, 9]) {
    assert.ok(r4.scenes.some(s => (s.text || '').includes(`next() returns element ${v}.`)));
  }

  // Set operations: Union, Intersection, Difference
  for (const [op, expected] of [
    ['Union', [1, 2, 7, 9, 12]],
    ['Intersection', [2, 9]],
    ['Difference', [7]]
  ]) {
    const ms = domain.createModel(r3.state);
    ms.other = '1, 2, 9, 12';
    ms.setOperation(op);
    const rs = ms.result();
    assert.equal(rs.error, null);
    assert.equal(rs.changed, true);
    assert.deepEqual(rs.state.values, expected, `${op} values`);
    assert.ok(rs.scenes.some(s => s.builderStruct), `${op} builderStruct`);
  }

  // Clear
  const mc = domain.createModel(r3.state);
  mc.clear();
  const rc = mc.result();
  assert.equal(rc.changed, true);
  assert.deepEqual(rc.state.values, []);
  assert.ok(rc.scenes.some(s => s.crossFinder || s.firstId == null));

  // Validation errors preserve state
  for (const [method, input, other, arg, expectedId] of [
    ['insert', '2, nope', '', undefined, 'val'],
    ['contains', '1, 2', '', undefined, 'val'],
    ['del', '100000', '', undefined, 'val'],
    ['setOperation', '', '1, nope', 'Union', 'other']
  ]) {
    const mv = domain.createModel({ values: [2], ids: [0], nextId: 1 });
    mv.input = input;
    mv.other = other;
    if (arg === undefined) mv[method]();
    else mv[method](arg);
    const rv = mv.result();
    assert.ok(rv.error);
    assert.equal(rv.error.id, expectedId);
    assert.equal(rv.changed, false);
    assert.deepEqual(rv.state.values, [2]);
  }
});

test('SortedLinkedSetLayout resolves clones, scene bounds, and legend-safe desktop camera framing', () => {
  const model = domain.createModel({ values: [2, 5, 9], ids: [0, 1, 2], nextId: 3 });
  model.input = '6';
  model.insert();
  const snapMeta = model.scenes.find(s => s.finder && (s.nextVars || []).length >= 0);
  const resolved = domain.layout.resolve({ meta: snapMeta });

  assert.equal(resolved.scene.nodes.length, model.scenes[model.scenes.indexOf(snapMeta)].nodes.length);
  assert.notEqual(resolved.scene.nodes, snapMeta.nodes);
  assert.ok(resolved.bounds.hasNodes);
  assert.ok(resolved.bounds.minX <= domain.VISUAL.struct.x - 195);

  const camDesktop = AlgoStruct.core.computeFittedCamera(domain.layout, resolved.bounds, 1440, 900);
  assert.ok(camDesktop.scale > 0.2 && camDesktop.scale <= 1.25);
  assert.ok(resolved.bounds.minX * camDesktop.scale + camDesktop.x >= 247.9);

  const defCam = AlgoStruct.core.computeDefaultCamera(domain.layout, 1440, 900);
  assert.ok(defCam.scale > 0.2 && defCam.scale <= 1.25);
});

test('SortedLinkedSetSceneCompiler emits declarative primitives for set, nodes, hover, finder, iterator, detour, and set ops', () => {
  // 1. Base idle scene + hover hitBoxes, dual focus rings, payload, tooltip
  const baseModel = domain.createModel({ values: [2, 5, 9], ids: [10, 11, 12], nextId: 13 });
  baseModel.showCurrent('Ready');
  const baseSnap = wrapSnaps(baseModel.scenes)[0];

  const compiledBase = domain.sceneCompiler.compile({
    snapA: baseSnap,
    snapB: null,
    t: 0,
    theme: CORE_THEMES.light,
    hoveredRecordId: 'node:10'
  });

  assert.equal(compiledBase.drawWorld, undefined);
  assert.equal(compiledBase.hideGrid, undefined);
  assert.ok(compiledBase.records.some(r => r.id === 'set:ref'));
  assert.ok(compiledBase.records.some(r => r.id === 'set:first'));
  assert.ok(compiledBase.records.some(r => r.id === 'set:size' && r.cells[0].text === '3'));
  assert.ok(compiledBase.connectors.some(c => c.id === 'struct:first:arrow'));

  const hoveredNode = compiledBase.records.find(r => r.id === 'node:10');
  assert.ok(hoveredNode);
  assert.equal(hoveredNode.hitBoxes.length, 2);
  assert.deepEqual(hoveredNode.payload, { nodeId: 10, value: 2, nextVal: 5 });
  assert.equal(hoveredNode.tooltip.text, 'Node(2) | next -> 5 (click to copy)');
  assert.ok(compiledBase.overlays.some(o => o.id === 'hover:body:10' && o.kind === 'strokeRect' && o.stroke === CORE_THEMES.light.RING_FOCUS));
  assert.ok(compiledBase.overlays.some(o => o.id === 'hover:elem:10' && o.kind === 'strokeRect' && o.stroke === CORE_THEMES.light.RING_FOCUS));

  // 2. Insert emits Finder, lFlash, newNode localVar, and interpolates cleanly
  const insModel = domain.createModel({ values: [2, 9], ids: [0, 1], nextId: 2 });
  insModel.input = '5';
  insModel.insert();
  const insSnaps = wrapSnaps(insModel.scenes);
  const newNodeIdx = insSnaps.findIndex(s => (s.meta.nodes || []).some(n => n.flashNew));
  assert.ok(newNodeIdx > 0);
  const compiledNew = domain.sceneCompiler.compile({
    snapA: insSnaps[newNodeIdx],
    snapB: null,
    t: 0,
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  assert.ok(compiledNew.overlays.some(o => o.kind === 'lFlash'));
  assert.ok(compiledNew.records.some(r => r.id === 'finder:ref'));
  assert.ok(compiledNew.pointers.some(p => p.id === 'ptr:var:newNode'));
  assert.equal(compiledNew.animated, true);

  const midInsert = domain.sceneCompiler.compile({
    snapA: insSnaps[newNodeIdx - 1],
    snapB: insSnaps[newNodeIdx],
    t: 0.5,
    theme: CORE_THEMES.dark,
    hoveredRecordId: null
  });
  assert.ok(midInsert.records.length > 0);

  // 3. Delete emits detour arrow and cross overlay
  const delModel = domain.createModel({ values: [2, 5, 9], ids: [0, 1, 2], nextId: 3 });
  delModel.input = '5';
  delModel.del();
  const delSnaps = wrapSnaps(delModel.scenes);
  const detourIdx = delSnaps.findIndex(s => (s.meta.nodes || []).some(n => n.detourNext));
  assert.ok(detourIdx > 0);
  const compiledDetour = domain.sceneCompiler.compile({
    snapA: delSnaps[detourIdx - 1],
    snapB: delSnaps[detourIdx],
    t: 0.5,
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  assert.ok(compiledDetour.connectors.some(c => c.route === 'detour'));

  // 4. Iterate places iterator primitives before set & node records in drawOrder
  const itModel = domain.createModel({ values: [2, 5], ids: [0, 1], nextId: 2 });
  itModel.iterate();
  const itSnaps = wrapSnaps(itModel.scenes);
  const itSnap = itSnaps.find(s => s.meta.iterator);
  const compiledIt = domain.sceneCompiler.compile({
    snapA: itSnap,
    snapB: null,
    t: 0,
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  assert.ok(compiledIt.pointers.some(p => p.id === 'ptr:iterator:ref'));
  assert.ok(compiledIt.pointers.some(p => p.id === 'ptr:iterator:current'));
  const itIdx = compiledIt.drawOrder.findIndex(entry => entry.value.id === 'ptr:iterator:current');
  const setIdx = compiledIt.drawOrder.findIndex(entry => entry.value.id === 'set:ref');
  assert.ok(itIdx >= 0 && setIdx >= 0 && itIdx < setIdx);

  // 5. Set operation (Union) emits opSetStructs, builderStruct polyline, and elem1/elem2 targetElementBorder
  const unionModel = domain.createModel({ values: [2, 9], ids: [0, 1], nextId: 2 });
  unionModel.other = '5, 9';
  unionModel.setOperation('Union');
  const unionSnaps = wrapSnaps(unionModel.scenes);
  const unionMid = unionSnaps.find(s =>
    s.meta.builderStruct &&
    s.meta.builderStruct.lastId != null &&
    (s.meta.nextVars || []).some(v => v.targetPart === 'element')
  );
  assert.ok(unionMid);
  const compiledUnion = domain.sceneCompiler.compile({
    snapA: unionMid,
    snapB: null,
    t: 0,
    theme: CORE_THEMES.dark,
    hoveredRecordId: null
  });
  assert.ok(compiledUnion.records.some(r => r.id === 'opset:0:ref'));
  assert.ok(compiledUnion.records.some(r => r.id === 'builder:last'));
  const lastArrow = compiledUnion.connectors.find(c => c.id === 'builder:last:arrow');
  assert.ok(lastArrow);
  assert.equal(lastArrow.route, 'polyline');
  assert.equal(lastArrow.cornerRadius, 16);
  assert.ok(compiledUnion.overlays.some(o => o.kind === 'strokeRect' && o.id.endsWith(':targetElementBorder')));
});

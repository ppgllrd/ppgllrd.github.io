import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const AlgoStruct = loadAlgoStruct([
  'shared/js/core/visualPrimitives.js',
  'shared/js/core/visualComponents.js',
  'shared/js/core/sceneInterpolation.js',
  'shared/js/core/semanticScene.js',
  'shared/js/core/trace.js',
  'shared/js/families/linkedJavaCommon.js',
  'shared/js/families/linkedJavaPort.js',
  'shared/js/core/SceneEngine.js',
  'shared/js/ui/icons.js',
  'shared/js/ui/chrome.js',
  'shared/js/ui/linkedJavaWorkspace.js',
  'apps/doublelinkedlist/model.js',
  'apps/doublelinkedlist/layout.js',
  'apps/doublelinkedlist/adapter.js',
  'apps/doublelinkedlist/descriptor.js',
  'apps/doublelinkedlist/app.js'
]);

function makeMockCanvas() {
  const noop = () => {};
  const ctx = {
    font: '14px sans-serif',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
    textAlign: 'left',
    textBaseline: 'alphabetic',
    save: noop,
    restore: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    roundRect: noop,
    rect: noop,
    fill: noop,
    stroke: noop,
    fillText: noop,
    strokeText: noop,
    setLineDash: noop,
    translate: noop,
    scale: noop,
    rotate: noop,
    clearRect: noop,
    measureText: text => ({ width: String(text || '').length * 8 })
  };
  return {
    width: 1200,
    height: 700,
    style: {},
    clientWidth: 1200,
    clientHeight: 700,
    getContext: () => ctx,
    addEventListener: noop,
    removeEventListener: noop,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1200, height: 700 })
  };
}

const { CORE_THEMES } = AlgoStruct.core;
const { doublelinkedlist } = AlgoStruct.domains;
const {
  DoubleListItem,
  DoubleLinkedListState,
  DoubleLinkedListModel,
  SnapshotRecorder,
  DoubleListUtils
} = doublelinkedlist;

function makeState(values) {
  return new DoubleLinkedListState(values.map(v => new DoubleListItem(v)));
}

function makeModel(values) {
  const m = new DoubleLinkedListModel();
  m.state = makeState(values);
  return m;
}

test('DoubleLinkedListModel: append, prepend, insert, get, set, del, iterate, clear, and undo', () => {
  // 1. Append from empty
  const m = new DoubleLinkedListModel();
  let rec = new SnapshotRecorder(m.state);
  m.append(10, rec);
  assert.equal(DoubleListUtils.getSize(m.state), 1);
  assert.equal(DoubleListUtils.getFirst(m.state), 10);
  assert.equal(DoubleListUtils.getLast(m.state), 10);
  assert.deepEqual(DoubleListUtils.toArray(m.state), [10]);
  assert.ok(rec.snapshots.length > 0);

  // 2. Append to non-empty
  rec = new SnapshotRecorder(m.state);
  m.append(20, rec);
  assert.equal(DoubleListUtils.getSize(m.state), 2);
  assert.equal(DoubleListUtils.getFirst(m.state), 10);
  assert.equal(DoubleListUtils.getLast(m.state), 20);
  assert.deepEqual(DoubleListUtils.toArray(m.state), [10, 20]);

  // 3. Prepend
  rec = new SnapshotRecorder(m.state);
  m.prepend(5, rec);
  assert.equal(DoubleListUtils.getSize(m.state), 3);
  assert.equal(DoubleListUtils.getFirst(m.state), 5);
  assert.equal(DoubleListUtils.getLast(m.state), 20);
  assert.deepEqual(DoubleListUtils.toArray(m.state), [5, 10, 20]);

  // 4. Insert in middle (index 1 < size/2 -> forward traversal)
  rec = new SnapshotRecorder(m.state);
  m.insert(1, 7, rec);
  assert.deepEqual(DoubleListUtils.toArray(m.state), [5, 7, 10, 20]);
  assert.equal(DoubleListUtils.getSize(m.state), 4);

  // 5. Insert in middle (index 3 >= size/2 -> backward traversal from last)
  rec = new SnapshotRecorder(m.state);
  m.insert(3, 15, rec);
  assert.deepEqual(DoubleListUtils.toArray(m.state), [5, 7, 10, 15, 20]);
  assert.equal(DoubleListUtils.getSize(m.state), 5);

  // 6. Get operations: index 0 (O(1) at first), index 4 (O(1) at last), index 2 (middle)
  rec = new SnapshotRecorder(m.state);
  assert.equal(m.get(0, rec), 5);
  rec = new SnapshotRecorder(m.state);
  assert.equal(m.get(4, rec), 20);
  rec = new SnapshotRecorder(m.state);
  assert.equal(m.get(2, rec), 10);

  // 7. Set operations: index 0, index 4, index 2
  rec = new SnapshotRecorder(m.state);
  m.set(0, 4, rec);
  assert.equal(DoubleListUtils.getFirst(m.state), 4);
  rec = new SnapshotRecorder(m.state);
  m.set(4, 25, rec);
  assert.equal(DoubleListUtils.getLast(m.state), 25);
  rec = new SnapshotRecorder(m.state);
  m.set(2, 11, rec);
  assert.deepEqual(DoubleListUtils.toArray(m.state), [4, 7, 11, 15, 25]);

  // 8. Iterate
  rec = new SnapshotRecorder(m.state);
  const out = m.iterate(rec);
  assert.deepEqual(out, [4, 7, 11, 15, 25]);

  // 9. Del middle node: index 2 (11)
  rec = new SnapshotRecorder(m.state);
  const removed = m.del(2, rec);
  assert.equal(removed, 11);
  assert.deepEqual(DoubleListUtils.toArray(m.state), [4, 7, 15, 25]);

  // Verify deletion snapshots contain bypass references and GC cross
  const hasBypass = rec.snapshots.some(s =>
    (s.nodes || []).some(n => n.bypassNext || n.bypassPrev)
  );
  assert.ok(hasBypass, 'Deletion must emit arched bypass references (above/below)');
  const hasGC = rec.snapshots.some(s =>
    (s.crossNodes || []).length > 0
  );
  assert.ok(hasGC, 'Deletion must mark unlinked node with red GC cross (×)');

  // 10. Del ends
  rec = new SnapshotRecorder(m.state);
  assert.equal(m.del(0, rec), 4);
  assert.deepEqual(DoubleListUtils.toArray(m.state), [7, 15, 25]);

  rec = new SnapshotRecorder(m.state);
  assert.equal(m.del(2, rec), 25);
  assert.deepEqual(DoubleListUtils.toArray(m.state), [7, 15]);

  // 11. Undo stack
  const prev = m.state;
  m.append(99, rec);
  assert.equal(DoubleListUtils.getLast(m.state), 99);
  m.pushHistory(prev);
  const restored = m.restoreFromHistory();
  assert.ok(restored);
  assert.deepEqual(DoubleListUtils.toArray(restored), [7, 15]);

  // 12. Clear
  rec = new SnapshotRecorder(m.state);
  m.clear(rec);
  assert.equal(DoubleListUtils.getSize(m.state), 0);
  assert.equal(DoubleListUtils.getFirst(m.state), null);
  assert.equal(DoubleListUtils.getLast(m.state), null);
});

test('DoubleLinkedListSceneCompiler compiles struct, doublyObject nodes, and antiparallel arrows', () => {
  const model = makeModel([10, 20, 30]);
  const rec = new SnapshotRecorder(model.state);
  rec.emit('idle', model.buildNodes());

  const snap = {
    resolved: doublelinkedlist.layout.resolve({ state: rec.snapshots[0] })
  };

  const compiled = doublelinkedlist.sceneCompiler.compile({
    snapA: snap,
    snapB: null,
    t: 0,
    theme: CORE_THEMES.light,
    hoveredRecordId: 'node:1'
  });

  assert.ok(compiled.records.some(r => r.id === 'struct:first'));
  assert.ok(compiled.records.some(r => r.id === 'struct:last'));
  assert.ok(compiled.records.some(r => r.id === 'struct:size'));

  // 3 doublyObject nodes compiled
  const nodeRecords = compiled.records.filter(r => r.id.startsWith('node:'));
  assert.equal(nodeRecords.length, 3);

  for (const nr of nodeRecords) {
    // 4 cells in record: [valueCell, prevPtrCell, elemPtrCell, nextPtrCell]
    assert.equal(nr.cells.length, 4);
    assert.equal(nr.w, 182);
    assert.equal(nr.h, 58);
  }

  // Antiparallel arrows between nodes
  const nextArrows = compiled.connectors.filter(c => c.id.endsWith(':next'));
  const prevArrows = compiled.connectors.filter(c => c.id.endsWith(':prev'));
  assert.equal(nextArrows.length, 2);
  assert.equal(prevArrows.length, 2);

  // Check heights: next arrows run along upper track (y + 20), prev along lower track (y + 38)
  for (const a of nextArrows) {
    assert.equal(a.y1, 270); // 250 + 20
    assert.equal(a.y2, 270);
  }
  for (const a of prevArrows) {
    assert.equal(a.y1, 288); // 250 + 38
    assert.equal(a.y2, 288);
  }

  // Element vertical arrows (from center y + 29 to y - 32)
  const elemArrows = compiled.connectors.filter(c => c.id.endsWith(':elemArrow'));
  assert.equal(elemArrows.length, 3);
  for (const ea of elemArrows) {
    assert.equal(ea.y1, 279); // 250 + 29
    assert.equal(ea.y2, 218); // 250 - 90 + 58
  }

  // Null pointer dots are centered at y + 29 (279), while non-null sit on tracks (prev=288, next=270)
  const firstNodeId = model.state.items[0].id;
  const midNodeId = model.state.items[1].id;
  const lastNodeId = model.state.items[2].id;
  assert.equal(compiled.dots.find(d => d.id === `dot:node:${firstNodeId}:prev`).y, 279);
  assert.equal(compiled.dots.find(d => d.id === `dot:node:${firstNodeId}:next`).y, 270);
  assert.equal(compiled.dots.find(d => d.id === `dot:node:${midNodeId}:prev`).y, 288);
  assert.equal(compiled.dots.find(d => d.id === `dot:node:${midNodeId}:next`).y, 270);
  assert.equal(compiled.dots.find(d => d.id === `dot:node:${lastNodeId}:prev`).y, 288);
  assert.equal(compiled.dots.find(d => d.id === `dot:node:${lastNodeId}:next`).y, 279);
});

test('DoubleLinkedList del() creates previous and next (even null) and highlights them as LHS and RHS', () => {
  for (const [values, index] of [
    [[10, 20, 30], 1], // middle: both previous and next non-null
    [[10, 20, 30], 0], // first: previous is null, next non-null
    [[10, 20, 30], 2], // last: next is null, previous non-null
    [[10], 0]          // single: both previous and next null
  ]) {
    const model = makeModel(values);
    const rec = new SnapshotRecorder(model.state);
    model.del(index, rec);

    const hasBothAux = rec.snapshots.some(s => {
      const labels = (s.ptrs || []).map(p => p.label);
      return labels.includes('current') && labels.includes('previous') && labels.includes('next');
    });
    assert.ok(hasBothAux, `del(${index}) on [${values}] must create previous and next alongside current`);

    // Check 4-phase assignment usage & green highlights on previous and next
    const nextUsedGreen = rec.snapshots.some(s => (s.greenPtrs || []).includes('next'));
    const prevUsedGreen = rec.snapshots.some(s => (s.greenPtrs || []).includes('previous'));
    assert.ok(nextUsedGreen, `del(${index}) on [${values}] must highlight next in green`);
    assert.ok(prevUsedGreen, `del(${index}) on [${values}] must highlight previous in green`);

    // Check target cell circle flashes occur (flashNext/flashPrev/flashStruct)
    const hasTargetFlash = rec.snapshots.some(
      s => s.flashNext != null || s.flashPrev != null || (s.flashStruct || []).length > 0
    );
    assert.ok(hasTargetFlash, `del(${index}) on [${values}] must trigger circleFlash on targets`);

    // Check scope exit crosses all three local variables
    const exitCross = rec.snapshots.find(s => (s.crossPtrs || []).includes('current'));
    assert.ok(exitCross, `del(${index}) must cross local pointers on exit`);
    assert.deepEqual(
      [...exitCross.crossPtrs].sort(),
      ['current', 'next', 'previous']
    );
  }
});

test('DoubleLinkedList clear() preserves dangling previous arrow in DANGLING orange dashed style until node GC', () => {
  const model = makeModel([10, 20, 30]);
  const [n1, n2, n3] = model.state.items;
  const rec = new SnapshotRecorder(model.state);
  model.clear(rec);

  // After first node (n1) disappears, second node (n2) still has prev === n1.id as dangling
  const danglingSnap = rec.snapshots.find(
    s =>
      s.ghosts &&
      s.ghosts[n1.id] &&
      (s.nodes || []).some(n => n.id === n2.id && n.prev === n1.id)
  );
  assert.ok(danglingSnap, 'clear() must retain n2.prev pointing to freed n1 while n1 is in ghosts');

  const resolved = doublelinkedlist.layout.resolve({ meta: danglingSnap });
  const compiled = doublelinkedlist.sceneCompiler.compile({
    snapA: { resolved },
    snapB: null,
    t: 0,
    theme: CORE_THEMES.light
  });

  const n2PrevArrow = compiled.connectors.find(c => c.id === `node:${n2.id}:prev`);
  assert.ok(n2PrevArrow, 'Compiled scene must include n2 dangling prev connector');
  assert.equal(n2PrevArrow.dashed, true, 'Dangling previous arrow must be dashed');
  assert.equal(n2PrevArrow.color, CORE_THEMES.light.DANGLING, 'Dangling previous arrow must use DANGLING color');

  // Later, after n2 is collected, n3.prev points to freed n2 in ghosts
  const danglingSnap2 = rec.snapshots.find(
    s =>
      s.ghosts &&
      s.ghosts[n2.id] &&
      (s.nodes || []).some(n => n.id === n3.id && n.prev === n2.id)
  );
  assert.ok(danglingSnap2, 'clear() must retain n3.prev pointing to freed n2 until n3 is collected');
});

test('DoubleLinkedList workspace buildInitial and operations resolve from snapshot.meta in SceneEngine (non-empty)', () => {
  const noop = () => {};
  globalThis.addEventListener = globalThis.addEventListener || noop;
  globalThis.removeEventListener = globalThis.removeEventListener || noop;
  globalThis.requestAnimationFrame = globalThis.requestAnimationFrame || (() => 1);
  globalThis.cancelAnimationFrame = globalThis.cancelAnimationFrame || noop;
  globalThis.devicePixelRatio = 1;

  const plugin = AlgoStruct.getApp('doublelinkedlist');
  assert.ok(plugin);

  const initial = plugin.buildInitial();
  assert.ok(initial.state.items.length >= 2, 'Initial sample DoubleLinkedList should have at least 2 nodes');
  assert.equal(initial.snapshots.length, 1);

  const engine = new AlgoStruct.core.SceneEngine(makeMockCanvas(), {
    theme: CORE_THEMES.light,
    layoutEngine: plugin.layoutEngine,
    sceneCompiler: plugin.sceneCompiler,
    viewOpts: plugin.initialViewOpts || {}
  });
  engine.snapshots = engine.resolveAllSnapshots(initial.snapshots, engine.viewOpts);
  engine.currentSnapshotIndex = 0;

  const compiledInitial = plugin.sceneCompiler.compile({
    snapA: engine.snapshots[0],
    snapB: null,
    t: 0,
    theme: CORE_THEMES.light
  });
  const initialNodes = compiledInitial.records.filter(r => r.id.startsWith('node:'));
  assert.equal(initialNodes.length, initial.state.items.length, 'Compiled initial scene must render all list nodes');
  const sizeRec = compiledInitial.records.find(r => r.id === 'struct:size');
  assert.equal(sizeRec.cells[0].text, String(initial.state.items.length));

  const svg = engine.exportSvg();
  assert.ok(svg.includes('<svg '));
  for (const item of initial.state.items) {
    assert.ok(svg.includes(`>${item.value}<`), `SVG must render element ${item.value}`);
  }
  assert.ok(!svg.includes('NaN'));

  // Run insert, del, and clear through linkedJavaPort.snapshots + resolveAllSnapshots + mid-morph compile + exportSvg
  const model = new DoubleLinkedListModel();
  model.state = initial.state;
  const rec = new SnapshotRecorder(model.state);
  model.insert(1, 42, rec);
  model.del(0, rec);
  model.clear(rec);
  const snaps = engine.resolveAllSnapshots(AlgoStruct.core.linkedJavaPort.snapshots(rec), engine.viewOpts);
  assert.ok(snaps.length > 5);

  engine.snapshots = snaps;
  for (let i = 0; i < snaps.length - 1; i++) {
    const mid = plugin.sceneCompiler.compile({
      snapA: snaps[i],
      snapB: snaps[i + 1],
      t: 0.5,
      theme: CORE_THEMES.dark
    });
    assert.ok(mid.bounds && Number.isFinite(mid.bounds.minX));
    engine.currentSnapshotIndex = i;
    const stepSvg = engine.exportSvg();
    assert.ok(!stepSvg.includes('NaN'), `SVG at snapshot ${i} must not contain NaN`);
  }
  engine.destroy();
});

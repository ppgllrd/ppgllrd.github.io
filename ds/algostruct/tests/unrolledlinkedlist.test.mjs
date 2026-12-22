import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

function makeMockCanvas() {
  const ctx = {
    save() {},
    restore() {},
    setTransform() {},
    clearRect() {},
    fillRect() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    arcTo() {},
    stroke() {},
    fill() {},
    arc() {},
    fillText() {},
    strokeText() {},
    measureText(str) {
      return { width: String(str).length * 7 };
    },
    translate() {},
    scale() {},
    rotate() {},
    roundRect() {},
    clip() {}
  };
  return {
    width: 1120,
    height: 640,
    style: {},
    parentElement: {
      clientWidth: 1120,
      clientHeight: 640,
      getBoundingClientRect() {
        return { width: 1120, height: 640, left: 0, top: 0 };
      }
    },
    getBoundingClientRect() {
      return { width: 1120, height: 640, left: 0, top: 0 };
    },
    getContext() {
      return ctx;
    },
    addEventListener() {},
    removeEventListener() {}
  };
}

function loadApp() {
  return loadAlgoStruct([
    'shared/js/core/SceneEngine.js',
    'shared/js/ui/icons.js',
    'shared/js/ui/session.js',
    'shared/js/ui/chrome.js',
    'apps/unrolledlinkedlist/model.js',
    'apps/unrolledlinkedlist/layout.js',
    'apps/unrolledlinkedlist/adapter.js',
    'apps/unrolledlinkedlist/descriptor.js',
    'apps/unrolledlinkedlist/app.js'
  ]);
}

function assertCleanNaming(snaps, opName) {
  for (const s of snaps) {
    assert.equal(/\bcursor\b/i.test(s.text || ''), false, `${opName}: message must use "current", not "cursor": ${s.text}`);
    for (const sc of s.meta?.auxScalars || []) {
      assert.notEqual(sc.id, 'j', `${opName}: must not show "j" scalar`);
      assert.notEqual(sc.id, 'src', `${opName}: must not show "src" scalar`);
      assert.notEqual(sc.id, 'dst', `${opName}: must not show "dst" scalar`);
    }
    for (const p of s.meta?.auxPtrs || []) {
      assert.ok(
        ['previous', 'current', 'next', 'newNode'].includes(p.id),
        `${opName}: unexpected local pointer name "${p.id}"`
      );
    }
  }
}

function assertCurrentNeverMovesBackward(snaps, opName) {
  let maxCurIdx = -1;
  for (const s of snaps) {
    const cur = (s.meta?.auxPtrs || []).find(p => p.id === 'current');
    if (!cur || cur.nodeId == null || cur.uninit) continue;
    const nodeIdx = (s.state?.nodes || []).findIndex(n => n.id === cur.nodeId);
    if (nodeIdx === -1) continue;
    assert.ok(
      nodeIdx >= maxCurIdx,
      `${opName}: current moved backward from node index ${maxCurIdx} to ${nodeIdx}`
    );
    maxCurIdx = nodeIdx;
  }
}

test('unrolledlinkedlist model: LinkedList pointer naming, forward-only current, 4-phase policy, stack crosses, and no j/cursor', () => {
  const AlgoStruct = loadApp();
  const ul = AlgoStruct.domains.unrolledlinkedlist;

  // Empty insert allocates first node with newNode + 4-phase list.first/last + stack exit cross
  const model = ul.createModel(ul.createEmptyState('empty'));
  const firstIns = model.append(10);
  assertCleanNaming(firstIns, 'append(empty)');
  assert.ok(firstIns.some(s => (s.meta?.flashStructDots || []).includes('first')));
  assert.ok(firstIns.some(s => (s.meta?.flashStructDots || []).includes('last')));
  assert.ok(firstIns.some(s => (s.meta?.crossPtrIds || []).includes('newNode')));

  model.append(20);
  model.append(30);
  model.append(40);
  assert.deepEqual(ul.toElements(model.getState()), [10, 20, 30, 40]);

  // Split uses `current` + `newNode` (never moves `current` backward) and crosses both on return
  const splitSnaps = model.insertAt(2, 25);
  assertCleanNaming(splitSnaps, 'split');
  assertCurrentNeverMovesBackward(splitSnaps, 'split');
  assert.ok(splitSnaps.some(s => (s.meta?.auxPtrs || []).some(p => p.id === 'newNode')));
  assert.ok(splitSnaps.some(s => (s.meta?.flashNodeNextDots || []).length > 0));
  assert.ok(splitSnaps.some(s => (s.meta?.crossPtrIds || []).includes('current') && (s.meta?.crossPtrIds || []).includes('newNode')));
  assert.deepEqual(ul.toElements(model.getState()), [10, 20, 25, 30, 40]);

  // setAt
  const setSnaps = model.setAt(1, 99);
  assertCleanNaming(setSnaps, 'setAt');
  assertCurrentNeverMovesBackward(setSnaps, 'setAt');
  assert.ok(setSnaps.some(s => (s.meta?.crossObjIds || []).length > 0));
  assert.ok(setSnaps.some(s => (s.meta?.crossPtrIds || []).includes('current')));
  assert.deepEqual(ul.toElements(model.getState()), [10, 99, 25, 30, 40]);

  // Merge (hasNext = true): uses `previous`, `current`, `next`
  const mergeModel = ul.createModel(ul.createEmptyState('sparse'));
  const mergeSnaps = mergeModel.removeAt(0);
  assertCleanNaming(mergeSnaps, 'merge(hasNext)');
  assertCurrentNeverMovesBackward(mergeSnaps, 'merge(hasNext)');
  assert.ok(mergeSnaps.some(s => (s.meta?.auxPtrs || []).some(p => p.id === 'next')));
  assert.ok(mergeSnaps.some(s => (s.meta?.crossNodeIds || []).length > 0));
  assert.ok(mergeSnaps.some(s => (s.meta?.crossPtrIds || []).includes('previous') && (s.meta?.crossPtrIds || []).includes('current')));
  assert.deepEqual(ul.toElements(mergeModel.getState()), [9, 15, 22, 31, 44]);

  // Delete from LAST node (!hasNext): `previous` & `current`, NEVER moves `current` backward!
  const lastMergeModel = ul.createModel(ul.createEmptyState('sparse'));
  const lastMergeSnaps = lastMergeModel.removeAt(5);
  assertCleanNaming(lastMergeSnaps, 'merge(lastNode)');
  assertCurrentNeverMovesBackward(lastMergeSnaps, 'merge(lastNode)');
  assert.ok(lastMergeSnaps.some(s => (s.meta?.crossNodeIds || []).length > 0));
  assert.deepEqual(ul.toElements(lastMergeModel.getState()), [4, 9, 15, 22, 31]);

  // Borrow from neighbor
  const borrowModel = ul.createModel(ul.buildStateFromChunks([[1, 2], [3, 4, 5]], 4));
  const borrowSnaps = borrowModel.removeAt(0);
  assertCleanNaming(borrowSnaps, 'borrow');
  assertCurrentNeverMovesBackward(borrowSnaps, 'borrow');
  assert.deepEqual(ul.toElements(borrowModel.getState()), [2, 3, 4, 5]);
});

test('unrolledlinkedlist model: animated Clear GCs nodes in place; Iterator uses global index; append uses list.last', () => {
  const AlgoStruct = loadApp();
  const ul = AlgoStruct.domains.unrolledlinkedlist;

  // 1. Animated Clear: first=null, last=null, size=0 (with circleFlash), GC Node #1, #2, #3 left-to-right with fixedNodeSlots!
  const clearModel = ul.createModel(ul.createEmptyState('sample'));
  const clearSnaps = clearModel.clearAnimated();
  assertCleanNaming(clearSnaps, 'clearAnimated');
  const firstNullIdx = clearSnaps.findIndex(s => s.meta?.nullFirst);
  const lastNullIdx = clearSnaps.findIndex(s => s.meta?.nullLast);
  const sizeFlashIdx = clearSnaps.findIndex(s => (s.meta?.flashStructDots || []).includes('size'));
  const sizeZeroIdx = clearSnaps.findIndex(s => s.meta?.displaySize === 0);
  assert.ok(firstNullIdx >= 0 && lastNullIdx > firstNullIdx && sizeFlashIdx > lastNullIdx && sizeZeroIdx > sizeFlashIdx);
  const gcNodeOrder = clearSnaps.flatMap(s => s.meta?.crossNodeIds || []);
  assert.deepEqual(gcNodeOrder, [1, 2, 3], 'Clear must GC nodes sequentially from left to right');
  // Every GC step keeps fixedNodeSlots so remaining nodes NEVER shift left
  for (const s of clearSnaps) {
    if ((s.meta?.crossNodeIds || []).length > 0) {
      assert.deepEqual(s.meta.fixedNodeSlots, { 1: 0, 2: 1, 3: 2 });
    }
  }
  assert.equal(clearModel.getState().nodes.length, 0);
  assert.equal(clearModel.getState().size, 0);

  // 2. Append on non-empty list uses `list.last` directly (never `list.first`!)
  const appendModel = ul.createModel(ul.createEmptyState('sample'));
  const appSnaps = appendModel.append(99);
  assertCleanNaming(appSnaps, 'append(non-empty)');
  assert.ok(appSnaps.some(s => s.meta?.structRoles?.last === 'NEW'), 'append must access list.last');
  assert.equal(appSnaps.some(s => s.meta?.structRoles?.first === 'NEW'), false, 'append must NOT traverse from list.first');
  const firstCurUninit = appSnaps.find(s => (s.meta?.auxPtrs || []).some(p => p.id === 'current' && p.uninit));
  assert.equal(firstCurUninit.meta.auxPtrs[0].anchorNodeId, 3, 'append current starts already under last node');
  assert.ok(appSnaps.some(s => (s.meta?.flashCountNodeIds || []).includes(3)), 'node.count gets circleFlash');
  assert.ok(appSnaps.some(s => (s.meta?.flashStructDots || []).includes('size')), 'list.size gets circleFlash');

  // 3. Traversal updates arrow BEFORE gliding box AND flashes red circle on `rem`
  const getModel = ul.createModel(ul.createEmptyState('sample'));
  const getSnaps = getModel.getAt(6);
  assert.ok(getSnaps.some(s => (s.meta?.auxScalars || []).some(sc => sc.id === 'rem' && sc.flash)), 'rem gets circleFlash before update');
  const arrowBeforeBox = getSnaps.some(s => {
    const c = (s.meta?.auxPtrs || []).find(p => p.id === 'current');
    return c && c.nodeId != null && c.anchorNodeId != null && c.nodeId !== c.anchorNodeId;
  });
  assert.ok(arrowBeforeBox, 'Arrow must interpolate to new node while box stays anchored at old node');

  // 4. Iterator: only current & index, index is GLOBAL [0..size], NEVER '-', all cells GREEN at end, no purple last chip
  const itModel = ul.createModel(ul.createEmptyState('sample'));
  const itSnaps = itModel.iterate();
  assertCleanNaming(itSnaps, 'iterate');
  assert.ok(itSnaps.some(s => s.meta?.iterator?.flashDot));
  assert.ok(itSnaps.some(s => s.meta?.iterator?.flashIndex));
  const doneSnap = itSnaps.find(s => s.meta?.iterator?.cross);
  assert.ok(doneSnap);
  assert.equal(doneSnap.meta.iterator.index, 8, 'Iterator final index must equal list.size (8), never indeterminate');
  assert.equal(doneSnap.meta.sequenceHighlightLast, false, 'Last sequence chip must NOT turn purple at completion');
  assert.equal(Object.values(doneSnap.meta.cellRoles || {}).filter(r => r === 'FOUND').length, 8, 'All 8 elements must remain FOUND/green at completion');
  const yieldedGlobalIndices = new Set();
  for (const s of itSnaps) {
    if (s.meta?.iterator) {
      assert.equal('slot' in s.meta.iterator, false, 'Iterator must not have slot property');
      assert.equal('hasNext' in s.meta.iterator, false, 'Iterator must not have hasNext property');
      assert.notEqual(s.meta.iterator.index, '-', 'Iterator index must never become indeterminate "-"');
      if (typeof s.meta.iterator.index === 'number') yieldedGlobalIndices.add(s.meta.iterator.index);
    }
  }
  assert.deepEqual([...yieldedGlobalIndices].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6, 7, 8], 'Iterator index must cover [0..size]');
  const lastYield = itSnaps.filter(s => (s.meta?.sequence || []).length === 8).pop();
  assert.ok(lastYield);
  assert.deepEqual(lastYield.meta.sequence, ['10', '20', '30', '40', '50', '60', '70', '80']);

  // Empty list iterator keeps index = 0 (not '-')
  const emptyItSnaps = ul.createModel(ul.createEmptyState('empty')).iterate();
  assert.ok(emptyItSnaps.every(s => !s.meta?.iterator || s.meta.iterator.index === 0));

  // 5. Inserted element box & arrow NEVER disappear during count/size circleFlash!
  for (const [label, fn] of [
    ['empty-append', () => ul.createModel(ul.createEmptyState('empty')).append(42)],
    ['free-append', () => ul.createModel(ul.createEmptyState('sample')).append(99)],
    ['shift-insert', () => ul.createModel(ul.createEmptyState('sample')).insertAt(1, 15)],
    ['split-insert', () => ul.createModel(ul.createEmptyState('fullsplit')).insertAt(2, 17)]
  ]) {
    const snaps = fn();
    const flashStep = snaps.find(s => (s.meta?.flashCountNodeIds || []).length > 0 && (s.meta?.flashStructDots || []).includes('size'));
    assert.ok(flashStep, `${label}: must have count/size flash step`);
    assert.ok((flashStep.meta?.objBoxes || []).length > 0, `${label}: inserted object box must stay visible during count/size flash`);
    assert.ok((flashStep.meta?.refArrows || []).length > 0, `${label}: inserted reference arrow must stay visible during count/size flash`);
  }

  // app.js wires Clear to clearAnimated()
  const appSource = fs.readFileSync(path.join(ROOT_DIR, 'apps/unrolledlinkedlist/app.js'), 'utf8');
  assert.ok(appSource.includes('model.clearAnimated()'));
});

test('unrolledlinkedlist scene compiler: vertical left-labeled Iterator, fixed-X Clear GC, direct arrow sweep, circleFlash, and polyline resampling', () => {
  const AlgoStruct = loadApp();
  const ul = AlgoStruct.domains.unrolledlinkedlist;
  const app = AlgoStruct.getApp('unrolledlinkedlist');
  const canvas = makeMockCanvas();
  globalThis.addEventListener = () => {};
  globalThis.removeEventListener = () => {};
  globalThis.requestAnimationFrame = () => 1;
  globalThis.cancelAnimationFrame = () => {};

  const engine = new AlgoStruct.core.SceneEngine(canvas, {
    layoutEngine: app.layoutEngine,
    sceneCompiler: app.sceneCompiler,
    theme: AlgoStruct.core.CORE_THEMES.light
  });
  const light = AlgoStruct.core.CORE_THEMES.light;

  // 1. Initial previous + current do NOT overlap (labels cleared!) AND have labels placed BELOW
  const model = ul.createModel(ul.createEmptyState('sample'));
  const delSnaps = model.removeAt(5);
  const initPairSnap = delSnaps.find(
    s => (s.meta?.auxPtrs || []).some(p => p.id === 'previous') && (s.meta?.auxPtrs || []).some(p => p.id === 'current')
  );
  assert.ok(initPairSnap);
  engine.enqueueOperation([initPairSnap], true);
  const pairScene = engine.currentScene();
  const pPrev = pairScene.pointers.find(p => p.id === 'auxptr:previous');
  const pCur = pairScene.pointers.find(p => p.id === 'auxptr:current');
  assert.ok(pPrev && pCur);
  assert.ok(pPrev.x < pCur.x, 'previous must start to the left of current');
  assert.ok(pCur.x < initPairSnap.resolved?.nodeLayouts?.[0]?.x || pCur.x < ul.UnrolledLinkedListLayout.resolve(initPairSnap, {}).nodeLayouts[0].x, 'current must sit slightly left of node start');
  assert.ok(Math.abs(pCur.x - pPrev.x) >= AlgoStruct.core.VISUAL_STANDARD.cell + 50, `previous and current labels must not overlap (prev.x=${pPrev.x}, cur.x=${pCur.x})`);
  assert.equal(pPrev.labelPosition, 'top');
  assert.equal(pCur.labelPosition, 'top');
  assert.ok(pPrev.y < ul.UnrolledLinkedListLayout.resolve(initPairSnap, {}).nodesY, 'temp pointers must sit in lane above nodes');

  // 2. When !showPrev, uninit `current` does NOT jump horizontally after initialization
  const getSnaps = ul.createModel(ul.createEmptyState('sample')).getAt(0);
  const sUninit = getSnaps.find(s => (s.meta?.auxPtrs || []).some(p => p.id === 'current' && p.uninit));
  const sInit = getSnaps.find(s => (s.meta?.auxPtrs || []).some(p => p.id === 'current' && !p.uninit && p.nodeId === 1));
  engine.enqueueOperation([sUninit], true);
  const scUninit = engine.currentScene().pointers.find(p => p.id === 'auxptr:current');
  engine.enqueueOperation([sInit], true);
  const scInit = engine.currentScene().pointers.find(p => p.id === 'auxptr:current');
  assert.equal(scUninit.x, scInit.x, 'current without previous must stay at its initial horizontal position');

  // 3. Iterator is a VERTICAL 2-field object (current above index) with LEFT labels whose ENTIRE body shifts RIGHT!
  const itModel = ul.createModel(ul.createEmptyState('sample'));
  const itSnaps = itModel.iterate();
  const itSnap1 = itSnaps.find(s => s.meta?.iterator?.anchorNodeId === 1 && s.meta.iterator.nodeId === 1 && s.meta.iterator.index === 0);
  const itSnap2 = itSnaps.find(s => s.meta?.iterator?.anchorNodeId === 2 && s.meta.iterator.nodeId === 2 && s.meta.iterator.index === 3);
  assert.ok(itSnap1 && itSnap2);
  engine.enqueueOperation([itSnap1], true);
  const itScene1 = engine.currentScene();
  engine.enqueueOperation([itSnap2], true);
  const itScene2 = engine.currentScene();

  assert.equal(itScene1.records.some(r => r.id === 'val:iter:slot'), false);
  assert.equal(itScene1.records.some(r => r.id === 'val:iter:hasNext'), false);
  const h1 = itScene1.pointers.find(p => p.id === 'ptr:iterator:obj');
  const h2 = itScene2.pointers.find(p => p.id === 'ptr:iterator:obj');
  const c1 = itScene1.pointers.find(p => p.id === 'ptr:iterator:cur');
  const c2 = itScene2.pointers.find(p => p.id === 'ptr:iterator:cur');
  const i1 = itScene1.records.find(r => r.id === 'val:iter:index');
  const i2 = itScene2.records.find(r => r.id === 'val:iter:index');
  assert.ok(h2.x > h1.x + 100, 'Entire iterator handle must shift right');
  assert.ok(c2.x > c1.x + 100, 'Iterator current field must shift right');
  assert.ok(i2.x > i1.x + 100, 'Iterator index field must shift right');
  assert.equal(i1.x, c1.x, 'Iterator index must stack vertically aligned with current');
  assert.ok(i1.y < c1.y - 50, 'Iterator index must sit vertically above current in the upper lane');
  assert.equal(h1.labelPosition, 'left');
  assert.equal(c1.labelPosition, 'left');

  // 4. Clear GC keeps Node #2 and Node #3 at EXACT same X after Node #1 disappears
  const clearSnaps = ul.createModel(ul.createEmptyState('sample')).clearAnimated();
  const beforeGc1 = clearSnaps.find(s => (s.meta?.crossNodeIds || []).includes(1));
  const afterGc1 = clearSnaps.find(s => (s.meta?.crossNodeIds || []).includes(2));
  const resBefore = ul.UnrolledLinkedListLayout.resolve(beforeGc1, {});
  const resAfter = ul.UnrolledLinkedListLayout.resolve(afterGc1, {});
  assert.equal(
    resBefore.nodeLayouts.find(n => n.id === 2).x,
    resAfter.nodeLayouts.find(n => n.id === 2).x,
    'Node #2 must NOT shift left when Node #1 is GCed'
  );
  assert.equal(
    resBefore.nodeLayouts.find(n => n.id === 3).x,
    resAfter.nodeLayouts.find(n => n.id === 3).x,
    'Node #3 must NOT shift left when Node #1 is GCed'
  );

  // 5. Reading a reference (ull-elemArrow -> ull-refArrow) keeps FULL arrow length at t=0.25 (NO grow from null!)
  const restSnap = ul.createModel(ul.createEmptyState('sample')).showCurrent('rest')[0];
  const refReadSnap = ul.createModel(ul.createEmptyState('sample')).setAt(0, 99).find(s => (s.meta?.refArrows || []).length > 0);
  const midRef = app.sceneCompiler.compile({
    snapA: { ...restSnap, resolved: ul.UnrolledLinkedListLayout.resolve(restSnap, {}) },
    snapB: { ...refReadSnap, resolved: ul.UnrolledLinkedListLayout.resolve(refReadSnap, {}) },
    t: 0.25,
    theme: light,
    viewOpts: { showGlobalIdx: true }
  });
  const refConn = midRef.connectors.find(c => c.id.startsWith('ull-refArrow:1:0'));
  assert.ok(refConn, 'refArrow must be present');
  assert.ok(Math.abs(refConn.y2 - refConn.y1) > 28, `Unchanged arrow must NOT shrink/grow from null during read (dy=${refConn.y2 - refConn.y1})`);

  // 5b. Reassigning a slot arrow during shift sweeps DIRECTLY to new target (never shrinks to null!)
  const shiftSnaps = ul.createModel(ul.createEmptyState('sample')).removeAt(0);
  const preAssignIdx = shiftSnaps.findIndex(s => (s.meta?.flashRefDots || []).includes('1:0'));
  assert.ok(preAssignIdx >= 0 && preAssignIdx + 1 < shiftSnaps.length);
  const midSweep = app.sceneCompiler.compile({
    snapA: { ...shiftSnaps[preAssignIdx], resolved: ul.UnrolledLinkedListLayout.resolve(shiftSnaps[preAssignIdx], {}) },
    snapB: { ...shiftSnaps[preAssignIdx + 1], resolved: ul.UnrolledLinkedListLayout.resolve(shiftSnaps[preAssignIdx + 1], {}) },
    t: 0.5,
    theme: light,
    viewOpts: { showGlobalIdx: true }
  });
  const sweepConn = midSweep.connectors.find(c => c.id === 'ull-refArrow:1:0:obj:1:1');
  assert.ok(sweepConn, 'Reassigned arrow must interpolate smoothly via sameOrigin');
  assert.ok(Math.abs(sweepConn.y2 - sweepConn.y1) > 40, 'Sweeping arrow must keep full vertical length');
  assert.ok(sweepConn.x2 > sweepConn.x1 + 10, 'Sweeping arrow tip must glide horizontally directly toward the right object');

  // 6. Smooth polyline morphing between 1-node (3-point 45° elbow) and 2-node (5-point bus) `last` arrow
  const s1 = ul.createModel(ul.buildStateFromChunks([[10, 20]], 4)).showCurrent('1')[0];
  const s2 = ul.createModel(ul.buildStateFromChunks([[10, 20], [30, 40]], 4)).showCurrent('2')[0];
  const mid = app.sceneCompiler.compile({
    snapA: { ...s1, resolved: ul.UnrolledLinkedListLayout.resolve(s1, {}) },
    snapB: { ...s2, resolved: ul.UnrolledLinkedListLayout.resolve(s2, {}) },
    t: 0.5,
    theme: light,
    viewOpts: { showGlobalIdx: true }
  });
  const midLast = mid.connectors.find(c => c.id === 'struct:last:arrow');
  assert.ok(midLast && Array.isArray(midLast.points) && midLast.points.length === 5);
  for (const pt of midLast.points) {
    assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y));
  }

  // 7. Clean SVG check in both themes & zero hardcoded colors
  for (const mode of ['light', 'dark']) {
    engine.theme = AlgoStruct.core.CORE_THEMES[mode];
    const svg = engine.exportSvg();
    assert.ok(svg.includes('<svg'));
    assert.equal(svg.includes('NaN'), false);
    assert.equal(svg.includes('[object Object]'), false);
  }
  const dir = path.join(ROOT_DIR, 'apps/unrolledlinkedlist');
  for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.js'))) {
    const content = fs.readFileSync(path.join(dir, file), 'utf8');
    assert.equal(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(content), false, `Hardcoded color in ${file}`);
  }
});

test('unrolledlinkedlist: no read-only flashes, solid ref transitions, and Iterator Z-plane above fixed last arrow', () => {
  const AlgoStruct = loadApp();
  const ul = AlgoStruct.domains.unrolledlinkedlist;
  const light = AlgoStruct.core.CORE_THEMES.light;

  // 1. No spurious circleFlash on read-only first/last/cap and no boxFlash on insert/append
  for (const [preset, fn] of [
    ['sample', m => m.append(99)],
    ['sample', m => m.insertAt(0, 5)],
    ['sample', m => m.getAt(4)],
    ['sample', m => m.setAt(1, 99)],
    ['sample', m => m.findValue(50)],
    ['sample', m => m.removeAt(0)],
    ['sample', m => m.iterate()],
    ['sample', m => m.clearAnimated()]
  ]) {
    const snaps = fn(ul.createModel(ul.createEmptyState(preset)));
    for (const s of snaps) {
      const sc = ul.UnrolledLinkedListSceneCompiler.compile({ snapA: s, snapB: null, t: 0, theme: light, viewOpts: { showGlobalIdx: true } });
      for (const ov of sc.overlays || []) {
        assert.notEqual(ov.id, 'flash:first', `Read-only flash:first must never appear: ${s.text}`);
        assert.notEqual(ov.id, 'flash:last', `Read-only flash:last must never appear: ${s.text}`);
        assert.notEqual(ov.id, 'flash:cap', `Read-only flash:cap must never appear: ${s.text}`);
      }
      const cellFlashes = (sc.overlays || []).filter(ov => ov.kind === 'boxFlash' && ov.id.startsWith('flash:cell:'));
      assert.ok(cellFlashes.length <= 1, `At most 1 cell boxFlash per frame, got ${cellFlashes.length} at: ${s.text}`);
    }
  }

  // 2. busY and struct:last:arrow are identical with and without Iterator
  const restSnap = ul.createModel(ul.createEmptyState('sample')).showCurrent('rest')[0];
  const iterSnap = ul.createModel(ul.createEmptyState('sample')).iterate().find(s => s.meta?.iterator);
  const resRest = ul.UnrolledLinkedListLayout.resolve(restSnap, { showGlobalIdx: true });
  const resIter = ul.UnrolledLinkedListLayout.resolve(iterSnap, { showGlobalIdx: true });
  assert.equal(resIter.busY, resRest.busY, 'busY must NOT move down when Iterator is shown');

  const scRest = ul.UnrolledLinkedListSceneCompiler.compile({ snapA: restSnap, snapB: null, t: 0, theme: light, viewOpts: { showGlobalIdx: true } });
  const scIter = ul.UnrolledLinkedListSceneCompiler.compile({ snapA: iterSnap, snapB: null, t: 0, theme: light, viewOpts: { showGlobalIdx: true } });
  const lastRest = scRest.connectors.find(c => c.id === 'struct:last:arrow');
  const lastIter = scIter.connectors.find(c => c.id === 'struct:last:arrow');
  assert.deepEqual(lastIter.points, lastRest.points, 'struct:last:arrow must stay at identical coordinates during iteration');

  // 3. Iterator elements are rendered AFTER struct:last:arrow in drawOrder (higher Z-plane)
  const order = scIter.drawOrder || [];
  const lastArrowIdx = order.findIndex(item => item.kind === 'connector' && item.value.id === 'struct:last:arrow');
  const iterCurIdx = order.findIndex(item => item.value?.id === 'ptr:iterator:cur');
  const iterValIdx = order.findIndex(item => item.value?.id === 'val:iter:index');
  assert.ok(lastArrowIdx >= 0, 'struct:last:arrow must be in drawOrder');
  assert.ok(iterCurIdx > lastArrowIdx, 'Iterator current must draw above struct:last:arrow');
  assert.ok(iterValIdx > lastArrowIdx, 'Iterator index must draw above struct:last:arrow');

  // 4. Inline value cell -> floating ull-obj transition keeps alpha = 1 (no fade blink)
  const refReadSnap = ul.createModel(ul.createEmptyState('sample')).setAt(0, 99).find(s => (s.meta?.refArrows || []).length > 0);
  const midRef = ul.UnrolledLinkedListSceneCompiler.compile({
    snapA: restSnap,
    snapB: refReadSnap,
    t: 0.25,
    theme: light,
    viewOpts: { showGlobalIdx: true }
  });
  const oldObjRec = midRef.records.find(r => r.id === 'ull-obj:old:1:0');
  assert.ok(oldObjRec, 'Floating old object must be present during setAt');
  assert.equal(oldObjRec.alpha ?? 1, 1, 'Lifted object must remain opaque (alpha = 1) with no blink');

  // 5. Borrow compaction keeps source slot arrow alive until nulled
  const rem4Snaps = ul.createModel(ul.createEmptyState('sample')).removeAt(4);
  const compactCopy = rem4Snaps.find(s => s.text.includes('Compacting next: next.elements[0] now points to'));
  assert.ok(compactCopy, 'Borrow compaction copy step must exist');
  assert.ok(
    (compactCopy.meta?.refArrows || []).some(r => r.fromNodeId === 3 && r.fromSlot === 1),
    'Compacting next must keep source arrow next.elements[1] visible until it is explicitly set to null'
  );
});

test('unrolledlinkedlist: previous/current zero init jump, Iterator clearance & center tip, LinkedList split/merge, ArrayList insert/delete', () => {
  const AlgoStruct = loadApp();
  const ul = AlgoStruct.domains.unrolledlinkedlist;
  const light = AlgoStruct.core.CORE_THEMES.light;
  const compile = (a, b = null, t = 0) =>
    ul.UnrolledLinkedListSceneCompiler.compile({ snapA: a, snapB: b, t, theme: light, viewOpts: { showGlobalIdx: true } });

  // 1. When previous + current start uninitialized, current's X stays identical right after `current = list.first`
  for (const idx of [0, 4]) {
    const snaps = ul.createModel(ul.createEmptyState('sample')).removeAt(idx);
    const uninitSnap = snaps.find(s => (s.meta?.auxPtrs || []).some(p => p.id === 'current' && p.uninit));
    const initSnap = snaps.find(s => (s.meta?.auxPtrs || []).some(p => p.id === 'current' && !p.uninit));
    const s0 = compile(uninitSnap);
    const s1 = compile(initSnap);
    const c0 = s0.pointers.find(p => p.id === 'auxptr:current');
    const c1 = s1.pointers.find(p => p.id === 'auxptr:current');
    assert.ok(c0 && c1);
    assert.equal(c1.x, c0.x, `removeAt(${idx}): current must NOT shift right after initialization`);
  }

  // 2. Iterator sits in the lane above the nodes, slightly left of the target node, pointing to its top-left corner
  const itSnaps = ul.createModel(ul.createEmptyState('sample')).iterate();
  const firstItSnap = itSnaps.find(s => s.meta?.iterator && !s.meta.iterator.uninit && s.meta.iterator.nodeId === 1);
  const resIt = ul.UnrolledLinkedListLayout.resolve(firstItSnap, { showGlobalIdx: true });
  const scIt = compile(firstItSnap);
  const itCur = scIt.pointers.find(p => p.id === 'ptr:iterator:cur');
  const itHandle = scIt.pointers.find(p => p.id === 'ptr:iterator:obj');
  const itArrow = scIt.connectors.find(c => c.id === 'ptr:iterator:arrow');
  const nl1 = resIt.nodeLayouts[0];
  const lastNl = resIt.nodeLayouts[resIt.nodeLayouts.length - 1];
  assert.ok(itHandle.y < resIt.nodesY - 100 && itCur.y < resIt.nodesY, 'Iterator must sit in lane above nodes');
  assert.ok(itCur.x < nl1.x, 'Iterator current must sit horizontally slightly left of node start');
  assert.equal(itArrow.x2, nl1.x, 'Iterator current arrow must point to top-left corner x of node');
  assert.equal(itArrow.y2, nl1.y, 'Iterator current arrow must point to top-left corner y of node');

  // 2b. Elements sit below nodes; indices/global indices/count/next labels sit above; last arrow clears all values
  const elemRec = scIt.records.find(r => r.id === 'ull-cell:1:0');
  const valCell = elemRec.cells.find(cell => cell.offsetY > 10);
  const ptrCell = elemRec.cells.find(cell => cell.offsetY === 0);
  const cntRec = scIt.records.find(r => r.id === 'ull-cnt:1');
  const nxtRec = scIt.records.find(r => r.id === 'ull-nxt:1');
  const gidxOv = scIt.overlays.find(o => o.id === 'ull-gidx:1:0');
  assert.ok(valCell && valCell.offsetY === 90, 'Elements must sit below nodes (+90)');
  assert.ok(ptrCell.topLabel && !ptrCell.bottomLabel, 'Slot index must sit above node');
  assert.ok(cntRec.cells[0].topLabel && !cntRec.cells[0].bottomLabel, 'count label must sit above node');
  assert.ok(nxtRec.cells[0].topLabel && !nxtRec.cells[0].bottomLabel, 'next label must sit above node');
  assert.ok(gidxOv && gidxOv.y < nl1.y, 'Global index must sit above node');
  const lastArrow = scIt.connectors.find(c => c.id === 'struct:last:arrow');
  assert.ok(resIt.busY > nl1.y + resIt.elemOffsetY + resIt.nodeH + 20, 'last bus must clear value boxes below nodes');
  assert.equal(lastArrow.points.at(-1).x, lastNl.countBox.cx, 'last arrow must rise beneath count cell, avoiding value boxes');

  // 3. LinkedList-style split creation (!wasLast) + ArrayList-style value insert
  const splitSnaps = ul.createModel(ul.createEmptyState('fullsplit')).insertAt(0, 1);
  const gapIdx = splitSnaps.findIndex(s => s.meta?.fixedNodeSlots);
  const spawnIdx = splitSnaps.findIndex(s => (s.meta?.uninitNextNodeIds || []).length > 0 && s.meta?.nodeOffsets);
  const newNextIdx = splitSnaps.findIndex(s => s.text.includes('newNode.next now'));
  const curNextIdx = splitSnaps.findIndex(s => s.text.includes('current.next now references newNode'));
  const descendIdx = splitSnaps.findIndex(s => s.text.includes('moves into its final position'));
  const slideRightIdx = splitSnaps.findIndex(s => s.text.includes('shifting existing elements one position right'));
  const spawnValIdx = splitSnaps.findIndex(s => s.text.includes('New object 1 appears at'));
  assert.ok(
    gapIdx > 0 && spawnIdx > gapIdx && newNextIdx > spawnIdx && curNextIdx > newNextIdx && descendIdx > curNextIdx && slideRightIdx > descendIdx && spawnValIdx > slideRightIdx,
    'Split must follow LinkedList sequence (gap -> spawn above uninit -> link -> descend) then ArrayList insert (slide right -> appear in place)'
  );
  assert.equal(
    (splitSnaps[slideRightIdx].meta?.objBoxes || []).some(b => b.id.startsWith('new:')),
    false,
    'Existing boxes must slide right BEFORE new value object appears'
  );
  const spawnedNewVal = (splitSnaps[spawnValIdx].meta?.objBoxes || []).find(b => b.id.startsWith('new:'));
  assert.ok(spawnedNewVal && spawnedNewVal.offsetY === 0, 'New inserted object must appear in its final spot (offsetY === 0)');

  // 4. LinkedList-style merge with right neighbor (!rightWasLast -> detour bypass -> GC -> disappear -> straighten -> close gap)
  const mergeMidSnaps = ul.createModel(ul.createEmptyState('sparse')).removeAt(0);
  const detourIdx = mergeMidSnaps.findIndex(s => (s.meta?.detourNextNodeIds || []).length > 0);
  const gcNodeIdx = mergeMidSnaps.findIndex(s => (s.meta?.crossNodeIds || []).length > 0);
  const disNodeIdx = mergeMidSnaps.findIndex(s => s.text.includes('disappears.'));
  const straightIdx = mergeMidSnaps.findIndex(s => s.text.includes('straightens.'));
  const closeGapIdx = mergeMidSnaps.findIndex(s => s.text.includes('close the gap.'));
  assert.ok(
    detourIdx > 0 && gcNodeIdx > detourIdx && disNodeIdx > gcNodeIdx && straightIdx > disNodeIdx && closeGapIdx > straightIdx,
    'Merge with trailing node must follow detour bypass -> GC -> remove with gap -> straighten -> close gap'
  );
  const detourScene = compile(mergeMidSnaps[detourIdx]);
  const bypassLink = detourScene.connectors.find(c => c.id === 'ull-link:1');
  assert.ok(bypassLink && bypassLink.route === 'polyline' && bypassLink.points.length >= 4, 'Bypass next arrow must route around emptied node');

  // 5. Merge when rightWasLast updates `list.last` cleanly
  const mergeLastSnaps = ul.createModel(ul.createEmptyState('sparse')).removeAt(4);
  assert.ok(mergeLastSnaps.some(s => s.text.includes('list.last now references')), 'Tail merge must update list.last');

  // 6. ArrayList-style interior delete: ref shifts -> GC cross -> slide remaining boxes left -> tail null
  const delMidSnaps = ul.createModel(ul.createEmptyState('sample')).removeAt(1);
  const lastRefShiftIdx = delMidSnaps.findIndex(s => s.text.includes('current.elements[1] now points to'));
  const gcObjIdx = delMidSnaps.findIndex(s => (s.meta?.crossObjIds || []).length > 0);
  const slideLeftIdx = delMidSnaps.findIndex(s => s.text.includes('shifting remaining objects left'));
  const tailNullIdx = delMidSnaps.findIndex(s => s.text.includes('now stores null.'));
  assert.ok(
    lastRefShiftIdx > 0 && gcObjIdx > lastRefShiftIdx && slideLeftIdx > gcObjIdx && tailNullIdx > slideLeftIdx,
    'Interior delete must follow ref shifts -> GC cross -> slide remaining left -> tail null'
  );

  // 7. SceneEngine resolveAllSnapshots cache must distinguish fixedNodeSlots & nodeOffsets,
  //    keep uninit `next` non-yellow, keep `list.last` stable in tail merge, and flash `count` before every count change
  const engine = new AlgoStruct.core.SceneEngine(makeMockCanvas(), {
    layoutEngine: AlgoStruct.getApp('unrolledlinkedlist').layoutEngine,
    sceneCompiler: AlgoStruct.getApp('unrolledlinkedlist').sceneCompiler,
    theme: light
  });

  // 7a. Split cache & non-yellow `next`
  const splitRes = engine.resolveAllSnapshots(splitSnaps, { showGlobalIdx: true });
  const splitGapRes = splitRes.find(s => s.meta?.fixedNodeSlots);
  const splitSpawnRes = splitRes.find(s => s.meta?.nodeOffsets && Object.keys(s.meta.nodeOffsets).length > 0);
  const splitDownRes = splitRes.find(s => s.text.includes('moves into its final position'));
  assert.equal(splitGapRes.resolved.nodeLayouts.find(n => n.id === 2).slotIdx, 2, 'Gap must open before newNode spawns');
  assert.ok(splitSpawnRes.resolved.nodeLayouts.find(n => n.id === 3).y < 100, 'newNode must spawn above baseline');
  assert.equal(splitDownRes.resolved.nodeLayouts.find(n => n.id === 3).y, 164, 'newNode must descend before elements move');
  const spawnScene = compile(splitSpawnRes);
  const uninitNextRec = spawnScene.records.find(r => r.id === 'ull-nxt:3');
  assert.ok(uninitNextRec && uninitNextRec.cells[0].fill !== light.WARM_CELL_BG, 'Uninitialized next cell must NOT turn yellow');

  // 7b. Mid-merge must slide remaining trailing nodes left after GC
  const mergeMidRes = engine.resolveAllSnapshots(mergeMidSnaps, { showGlobalIdx: true });
  const disNodeRes = mergeMidRes.find(s => s.text.includes('disappears.'));
  const closeGapRes = mergeMidRes.find(s => s.text.includes('close the gap.'));
  assert.ok(
    closeGapRes.resolved.nodeLayouts.find(n => n.id === 3).x < disNodeRes.resolved.nodeLayouts.find(n => n.id === 3).x,
    'Remaining nodes must shift left after GC'
  );

  // 7c. Tail merge must keep list.last pinned to mergeLeft (never jump back to deleted tail)
  const mergeTailRes = engine.resolveAllSnapshots(mergeLastSnaps, { showGlobalIdx: true });
  const lastDoneIdx = mergeTailRes.findIndex(s => s.text.includes('list.last now references'));
  const tailTips = new Set();
  for (let i = lastDoneIdx; i < mergeTailRes.length; i++) {
    const la = compile(mergeTailRes[i]).connectors.find(c => c.id === 'struct:last:arrow');
    tailTips.add(la.points ? la.points.at(-1).x : la.x2);
  }
  assert.equal(tailTips.size, 1, 'list.last must stay pinned on mergeLeft through stack exit and GC');

  // 7d. Every node.count modification must be preceded by flashCountNodeIds on that node
  for (const [label, snaps] of [
    ['empty-append', ul.createModel(ul.createEmptyState('empty')).append(42)],
    ['sample-insert', ul.createModel(ul.createEmptyState('sample')).insertAt(1, 15)],
    ['fullsplit-insert', splitSnaps],
    ['sample-borrow-next', ul.createModel(ul.createEmptyState('sample')).removeAt(3)],
    ['borrow-prev', ul.createModel(ul.buildStateFromChunks([[10, 20, 30], [40, 50]], 4)).removeAt(3)],
    ['sparse-merge-mid', mergeMidSnaps],
    ['sparse-merge-tail', mergeLastSnaps]
  ]) {
    for (let i = 1; i < snaps.length; i++) {
      const prev = snaps[i - 1], cur = snaps[i];
      const prevMap = new Map((prev.state?.nodes || []).map(n => [n.id, n.count]));
      for (const n of cur.state?.nodes || []) {
        if (prevMap.has(n.id) && prevMap.get(n.id) !== n.count) {
          assert.ok(
            (prev.meta?.flashCountNodeIds || []).includes(n.id),
            `${label}: node #${n.id} count changed (${prevMap.get(n.id)} -> ${n.count}) without prior flashCountNodeIds`
          );
        }
      }
    }
  }
});



import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const AlgoStruct = loadAlgoStruct([
  'shared/js/core/themes.js',
  'shared/js/core/visualPrimitives.js',
  'shared/js/core/visualComponents.js',
  'shared/js/core/sceneInterpolation.js',
  'shared/js/core/semanticScene.js',
  'shared/js/core/trace.js',
  'shared/js/families/arrayCommon.js',
  'shared/js/core/SceneEngine.js',
  'shared/js/ui/icons.js',
  'shared/js/ui/session.js',
  'shared/js/ui/chrome.js',
  'shared/js/appsCatalog.js',
  'apps/sortedarraypriorityqueue/model.js',
  'apps/sortedarraypriorityqueue/layout.js',
  'apps/sortedarraypriorityqueue/adapter.js',
  'apps/sortedarraypriorityqueue/descriptor.js',
  'apps/sortedarraypriorityqueue/app.js'
]);

const { CORE_THEMES } = AlgoStruct.core;
const sapq = AlgoStruct.domains.sortedarraypriorityqueue;

function compile(snapA, snapB = null, t = 0) {
  const resolve = s => (s ? { ...s, resolved: sapq.SortedArrayPriorityQueueLayout.resolve(s) } : null);
  return sapq.SortedArrayPriorityQueueSceneCompiler.compile({
    snapA: resolve(snapA),
    snapB: resolve(snapB),
    t,
    rawMorphProgress: t,
    theme: CORE_THEMES.light
  });
}

function makeMockCanvas() {
  const noop = () => {};
  const ctx = {
    font: '14px sans-serif',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    textAlign: 'start',
    textBaseline: 'alphabetic',
    save: noop,
    restore: noop,
    setTransform: noop,
    translate: noop,
    scale: noop,
    rotate: noop,
    setLineDash: noop,
    clearRect: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    arcTo: noop,
    roundRect: noop,
    fill: noop,
    stroke: noop,
    fillRect: noop,
    strokeRect: noop,
    fillText: noop,
    measureText: text => ({ width: String(text ?? '').length * 8 })
  };
  const rect = () => ({ width: 800, height: 600, left: 0, top: 0 });
  return {
    width: 800,
    height: 600,
    style: {},
    parentElement: { clientWidth: 800, clientHeight: 600, getBoundingClientRect: rect },
    getBoundingClientRect: rect,
    getContext: () => ctx,
    addEventListener: noop,
    removeEventListener: noop
  };
}

test('SortedArrayPriorityQueue sample stores descending elements and shows first/last labels properly', () => {
  const sample = sapq.createSampleState(6);
  assert.equal(sample.capacity, 6);
  assert.equal(sample.size, 4);
  assert.deepEqual(sapq.activeList(sample.storage, sample.size), [9, 7, 5, 2]);

  const model = new sapq.SortedArrayPriorityQueueModel(sample);
  const idle = model.buildIdleSnapshot();
  const scene = compile(idle);

  // Struct has queue header + elements & size fields (no first/last fields on struct, no Finder)
  assert.equal(scene.pointers.some(p => p.label === 'queue'), true);
  assert.equal(scene.pointers.some(p => p.label === 'finder'), false);

  const labelAtLast = scene.overlays.find(o => o.kind === 'textLabel' && o.text === 'last');
  const labelAtFirst = scene.overlays.find(o => o.kind === 'textLabel' && o.text === 'first');
  assert.ok(labelAtLast, 'should render last label under index 0');
  assert.ok(labelAtFirst, 'should render first label under index size - 1');
  assert.ok(labelAtLast.x < labelAtFirst.x, 'last (index 0) must sit left of first (index size - 1)');

  // Singleton queue shows combined 'first/last' label
  const singleModel = new sapq.SortedArrayPriorityQueueModel({
    capacity: 6,
    storage: [5, null, null, null, null, null],
    size: 1
  });
  const singleScene = compile(singleModel.buildIdleSnapshot());
  assert.ok(singleScene.overlays.some(o => o.kind === 'textLabel' && o.text === 'first/last'));
  assert.equal(singleScene.overlays.some(o => o.kind === 'textLabel' && o.text === 'first'), false);
  assert.equal(singleScene.overlays.some(o => o.kind === 'textLabel' && o.text === 'last'), false);
});

test('SortedArrayPriorityQueue enqueue uses binary search without Finder and places duplicates behind (left of) existing equals', () => {
  let state = sapq.createSampleState(6); // [9, 7, 5, 2]
  let m = new sapq.SortedArrayPriorityQueueModel(state);

  // Enqueue duplicate 5: should go behind (to the left of) existing 5 at index 2 (not index 3)
  const dup = m.enqueue(5);
  assert.equal(dup.result, 2);
  assert.deepEqual(sapq.activeList(dup.nextState.storage, dup.nextState.size), [9, 7, 5, 5, 2]);
  assert.equal(dup.snapshots.some(s => Boolean(s.meta.finder)), false, 'must NOT create Finder struct');
  assert.ok(dup.snapshots.some(s => (s.meta.searchBoxes || []).length >= 2), 'must show binary search pills');
  assert.ok(dup.snapshots.some(s => (s.meta.objBoxes || []).length > 0 && (s.meta.refArrows || []).length > 0));

  // Verify mid-morph search pill scene compiles cleanly
  const bsSnap = dup.snapshots.find(s => (s.meta.searchBoxes || []).length > 0 && s.meta.searchCompare);
  const compiledBs = compile(bsSnap);
  assert.ok(compiledBs.overlays.some(o => o.kind === 'callout'));

  // Insert duplicate 9 -> index 0 (left of existing 9)
  m = new sapq.SortedArrayPriorityQueueModel(dup.nextState);
  const frontDup = m.enqueue(9);
  assert.equal(frontDup.result, 0);
  assert.deepEqual(sapq.activeList(frontDup.nextState.storage, frontDup.nextState.size), [9, 9, 7, 5, 5, 2]);

  // Now full (size=6, cap=6): enqueue(1) triggers capacity doubling and inserts at end (index 6)
  m = new sapq.SortedArrayPriorityQueueModel(frontDup.nextState);
  const grown = m.enqueue(1);
  assert.equal(grown.nextState.capacity, 12);
  assert.equal(grown.result, 6);
  assert.deepEqual(sapq.activeList(grown.nextState.storage, grown.nextState.size), [9, 9, 7, 5, 5, 2, 1]);
  assert.ok(grown.snapshots.some(s => s.meta.labels?.some(l => l.text === 'old elements')));
  assert.ok(grown.snapshots.some(s => s.meta.crossOldArray));

  // Verify the reference-assignment step at idx === curSize (6) already renders the new value box before size++
  const assignSnap = grown.snapshots.find(
    s => s.meta.storage?.[6] === 1 && s.meta.size === 6
  );
  assert.ok(assignSnap, 'expected snapshot after storing elements[6]=1 before size increment');
  const compiledAssign = compile(assignSnap);
  const cell6 = compiledAssign.records.find(r => r.entityId === 'c6');
  assert.equal(cell6.cells.length, 2, 'elements[6] value box must appear immediately on reference assignment');
});

test('SortedArrayPriorityQueue first() returns first without removing and dequeue() removes in O(1) without returning', () => {
  const state = sapq.createSampleState(6); // [9, 7, 5, 2]
  let m = new sapq.SortedArrayPriorityQueueModel(state);

  const firstRes = m.firstOp();
  assert.equal(firstRes.result, 2);
  assert.deepEqual(sapq.activeList(firstRes.nextState.storage, firstRes.nextState.size), [9, 7, 5, 2]);

  const dq1 = m.dequeue();
  assert.equal(dq1.result, null, 'dequeue must not return a value');
  assert.equal(dq1.nextState.size, 3);
  assert.deepEqual(sapq.activeList(dq1.nextState.storage, dq1.nextState.size), [9, 7, 5]);
  assert.equal(dq1.nextState.storage[3], null);
  assert.ok(dq1.snapshots.some(s => (s.meta.crossCells || []).includes(3)));

  // Drain down to singleton then empty
  m = new sapq.SortedArrayPriorityQueueModel({ capacity: 4, storage: [9, 7, null, null], size: 2 });
  const dqToOne = m.dequeue();
  assert.equal(dqToOne.nextState.size, 1);
  const oneScene = compile(dqToOne.snapshots[dqToOne.snapshots.length - 1]);
  assert.ok(oneScene.overlays.some(o => o.text === 'first/last'));

  m = new sapq.SortedArrayPriorityQueueModel(dqToOne.nextState);
  const dqToEmpty = m.dequeue();
  assert.equal(dqToEmpty.nextState.size, 0);
  assert.equal(m.sizeOp().result, 1);
  assert.equal(new sapq.SortedArrayPriorityQueueModel(dqToEmpty.nextState).isEmpty().result, true);
  assert.equal(new sapq.SortedArrayPriorityQueueModel(dqToEmpty.nextState).firstOp().result, null);
  assert.equal(new sapq.SortedArrayPriorityQueueModel(dqToEmpty.nextState).dequeue().result, null);

  // Clear nulls remaining items and sets size to 0
  const clr = new sapq.SortedArrayPriorityQueueModel(state).clear();
  assert.equal(clr.nextState.size, 0);
  assert.deepEqual(clr.nextState.storage, [null, null, null, null, null, null]);
});

test('SortedArrayPriorityQueue SceneEngine SVG export produces valid SVGs in light & dark themes', () => {
  const noop = () => {};
  globalThis.addEventListener = globalThis.addEventListener || noop;
  globalThis.removeEventListener = globalThis.removeEventListener || noop;
  globalThis.requestAnimationFrame = globalThis.requestAnimationFrame || (() => 1);
  globalThis.cancelAnimationFrame = globalThis.cancelAnimationFrame || noop;
  globalThis.devicePixelRatio = 1;

  const plugin = AlgoStruct.getApp('sortedarraypriorityqueue');
  assert.ok(plugin);
  const initial = plugin.buildInitial();
  const canvas = makeMockCanvas();
  const engine = new AlgoStruct.core.SceneEngine(canvas, {
    theme: CORE_THEMES.light,
    layoutEngine: plugin.layoutEngine,
    sceneCompiler: plugin.sceneCompiler,
    viewOpts: plugin.initialViewOpts || {}
  });
  engine.snapshots = engine.resolveAllSnapshots(initial.snapshots, engine.viewOpts);
  engine.currentSnapshotIndex = 0;

  const svgLight = engine.exportSvg();
  assert.ok(svgLight.includes('<svg xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(svgLight.includes('first'));
  assert.ok(svgLight.includes('last'));
  assert.ok(!svgLight.includes('NaN'));

  engine.setTheme(CORE_THEMES.dark);
  const svgDark = engine.exportSvg({ mode: 'viewport', includeBackground: true });
  assert.ok(!svgDark.includes('NaN'));
  engine.destroy();
});

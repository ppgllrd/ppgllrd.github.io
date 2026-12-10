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
  'shared/js/families/linkedJavaCommon.js',
  'shared/js/families/linkedJavaPort.js',
  'shared/js/core/SceneEngine.js',
  'shared/js/ui/icons.js',
  'shared/js/ui/session.js',
  'shared/js/ui/chrome.js',
  'shared/js/appsCatalog.js',
  'apps/sortedlinkedpriorityqueue/model.js',
  'apps/sortedlinkedpriorityqueue/layout.js',
  'apps/sortedlinkedpriorityqueue/adapter.js',
  'apps/sortedlinkedpriorityqueue/descriptor.js',
  'apps/sortedlinkedpriorityqueue/app.js'
]);

const { CORE_THEMES } = AlgoStruct.core;
const domain = AlgoStruct.domains.sortedlinkedpriorityqueue;
const port = AlgoStruct.core.linkedJavaPort;

function compile(snapA, snapB = null, t = 0) {
  const resolve = s => (s ? { ...s, resolved: domain.layout.resolve(s) } : null);
  return domain.sceneCompiler.compile({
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

test('SortedLinkedPriorityQueue sample is ascending, struct has only first and size, and shows first/last labels', () => {
  const plugin = AlgoStruct.getApp('sortedlinkedpriorityqueue');
  const initial = plugin.buildInitial();
  const values = domain.QueueUtils.toArray(initial.state);
  assert.ok(values.length >= 2);
  for (let i = 1; i < values.length; i++) {
    assert.ok(values[i - 1] <= values[i], 'initial sample must be sorted ascending');
  }

  const scene = compile(initial.snapshots[0]);
  assert.ok(scene.records.some(r => r.id === 'struct:header' && r.leftLabel?.text === 'queue'));
  assert.ok(scene.records.some(r => r.id === 'struct:first'));
  assert.ok(scene.records.some(r => r.id === 'struct:size'));
  assert.equal(scene.records.some(r => r.id === 'struct:last'), false, 'struct must NOT have a last field');

  const recFirst = scene.records.find(r => r.headerLabel?.text === 'first');
  const recLast = scene.records.find(r => r.headerLabel?.text === 'last');
  assert.ok(recFirst, 'should render first label below first node');
  assert.ok(recLast, 'should render last label below last node');
  assert.ok(recFirst.x < recLast.x, 'first (left) must sit left of last (right)');

  // Singleton shows 'first/last'
  const oneState = new domain.SortedLinkedPriorityQueueState([new domain.QueueItem(7)]);
  const oneSnaps = port.idle(domain, domain.SortedLinkedPriorityQueueModel, oneState, 'singleton');
  const oneScene = compile(oneSnaps[0]);
  assert.ok(oneScene.records.some(r => r.headerLabel?.text === 'first/last'));
  assert.equal(oneScene.records.some(r => r.headerLabel?.text === 'first'), false);
  assert.equal(oneScene.records.some(r => r.headerLabel?.text === 'last'), false);
});

test('SortedLinkedPriorityQueue enqueue uses previous & current to insert in ascending order (duplicates placed after existing equals)', () => {
  const model = new domain.SortedLinkedPriorityQueueModel();
  model.state = domain.EMPTY_STATE;

  // Enqueue into empty queue -> singleton
  let rec = new domain.SnapshotRecorder(model.state);
  model.enqueue(5, rec);
  let snaps = port.snapshots(rec);
  assert.deepEqual(domain.QueueUtils.toArray(model.state), [5]);
  assert.ok(snaps.some(s => (s.meta.ptrs || []).some(p => p.label === 'previous') && (s.meta.ptrs || []).some(p => p.label === 'current')));
  const firstIdOriginal5 = model.state.items[0].id;

  // Front insert: 2 -> [2, 5]
  rec = new domain.SnapshotRecorder(model.state);
  model.enqueue(2, rec);
  snaps = port.snapshots(rec);
  assert.deepEqual(domain.QueueUtils.toArray(model.state), [2, 5]);
  assert.ok(snaps.some(s => (s.meta.crossPtrs || []).includes('previous') && (s.meta.crossPtrs || []).includes('current')));

  // Tail insert: 9 -> [2, 5, 9]
  rec = new domain.SnapshotRecorder(model.state);
  model.enqueue(9, rec);
  assert.deepEqual(domain.QueueUtils.toArray(model.state), [2, 5, 9]);

  // Duplicate 5 -> must be placed AFTER (to the right of) existing 5 (firstIdOriginal5)
  rec = new domain.SnapshotRecorder(model.state);
  model.enqueue(5, rec);
  snaps = port.snapshots(rec);
  assert.deepEqual(domain.QueueUtils.toArray(model.state), [2, 5, 5, 9]);
  assert.equal(model.state.items[1].id, firstIdOriginal5, 'existing 5 must stay ahead of newly enqueued duplicate 5');
  assert.notEqual(model.state.items[2].id, firstIdOriginal5);

  // Compile mid-traversal and final enqueue snapshots cleanly
  for (const sn of snaps) {
    const sc = compile(sn);
    assert.ok(sc.records.length > 0);
  }
});

test('SortedLinkedPriorityQueue first() reads without removing, dequeue() removes O(1) without returning, and clear() empties', () => {
  const model = new domain.SortedLinkedPriorityQueueModel();
  model.state = new domain.SortedLinkedPriorityQueueState([
    new domain.QueueItem(2),
    new domain.QueueItem(5),
    new domain.QueueItem(9)
  ]);

  // first() returns 2 without removing
  let rec = new domain.SnapshotRecorder(model.state);
  const fVal = model.first(rec);
  assert.equal(fVal, 2);
  assert.deepEqual(domain.QueueUtils.toArray(model.state), [2, 5, 9]);

  // dequeue() removes 2 in O(1) without returning a value
  rec = new domain.SnapshotRecorder(model.state);
  const dqRet = model.dequeue(rec);
  const dqSnaps = port.snapshots(rec);
  assert.equal(dqRet, null);
  assert.deepEqual(domain.QueueUtils.toArray(model.state), [5, 9]);
  assert.ok(dqSnaps.some(s => (s.meta.crossNodes || []).length === 1));

  // Dequeue down to singleton and verify 'first/last'
  rec = new domain.SnapshotRecorder(model.state);
  model.dequeue(rec);
  const oneSnaps = port.snapshots(rec);
  const lastOneScene = compile(oneSnaps[oneSnaps.length - 1]);
  assert.ok(lastOneScene.records.some(r => r.headerLabel?.text === 'first/last'));

  // Clear empties remaining node
  rec = new domain.SnapshotRecorder(model.state);
  model.clear(rec);
  const clrSnaps = port.snapshots(rec);
  assert.deepEqual(domain.QueueUtils.toArray(model.state), []);
  assert.ok(clrSnaps.some(s => (s.meta.crossNodes || []).length === 1));
});

test('SortedLinkedPriorityQueue SceneEngine SVG export produces valid SVGs in light & dark themes', () => {
  const noop = () => {};
  globalThis.addEventListener = globalThis.addEventListener || noop;
  globalThis.removeEventListener = globalThis.removeEventListener || noop;
  globalThis.requestAnimationFrame = globalThis.requestAnimationFrame || (() => 1);
  globalThis.cancelAnimationFrame = globalThis.cancelAnimationFrame || noop;
  globalThis.devicePixelRatio = 1;

  const plugin = AlgoStruct.getApp('sortedlinkedpriorityqueue');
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

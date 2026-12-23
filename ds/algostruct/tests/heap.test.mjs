import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const AlgoStruct = loadAlgoStruct([
  'apps/heap/model.js',
  'apps/heap/layout.js',
  'apps/heap/adapter.js'
]);
const { TraceRecorder, CORE_THEMES } = AlgoStruct.core;
const { HeapUtils, MinHeapModel, HeapLayout, HeapSceneCompiler, emptyHeapMeta } = AlgoStruct.domains.heap;

test('MinHeapModel insert maintains min-heap invariant across sift-ups', () => {
  const model = new MinHeapModel([]);
  const rec = new TraceRecorder([], emptyHeapMeta());
  for (const v of [40, 15, 30, 8, 22, 5]) {
    model.insert(v, rec);
    assert.ok(HeapUtils.isValidMinHeap(model.items));
  }
  assert.equal(model.items[0].value, 5);
  assert.equal(model.items.length, 6);
});

test('MinHeapModel minimum, extractMin arrow, and sorted extraction work cleanly', () => {
  const model = new MinHeapModel([]);
  const rec = new TraceRecorder([], emptyHeapMeta());
  model.buildHeap([25, 10, 42, 3, 18, 7, 31], rec);
  assert.ok(HeapUtils.isValidMinHeap(model.items));

  const minRec = new TraceRecorder(model.items, emptyHeapMeta());
  assert.equal(model.minimum(minRec), 3);
  assert.ok(minRec.snapshots.some(s => s.meta.highlights.get(0) === 'NEW'));

  const extRec = new TraceRecorder(model.items, emptyHeapMeta());
  const firstMin = model.extractMin(extRec);
  assert.equal(firstMin, 3);
  assert.ok(extRec.snapshots.some(s => (s.meta.arrows || []).some(a => a.from === 6 && a.to === 0)));

  const extracted = [firstMin];
  while (model.items.length > 0) {
    const min = model.extractMin(rec);
    assert.notEqual(min, null);
    extracted.push(min);
    assert.ok(HeapUtils.isValidMinHeap(model.items));
  }

  assert.deepEqual(extracted, [3, 7, 10, 18, 25, 31, 42]);
  assert.equal(model.extractMin(rec), null);
});

test('MinHeapModel Floyd buildHeap emits heapifiedSet and activeSubtree, and visualizeArrayMapping emits levelMap', () => {
  const model = new MinHeapModel([]);
  const buildRec = new TraceRecorder([], emptyHeapMeta());
  model.buildHeap([40, 10, 30, 50, 20, 5, 15], buildRec);
  assert.ok(HeapUtils.isValidMinHeap(model.items));
  assert.ok(buildRec.snapshots.some(s => s.meta.heapifiedSet && s.meta.heapifiedSet.size > 0));
  assert.ok(buildRec.snapshots.some(s => s.meta.activeSubtree && s.meta.activeSubtree.size > 0));

  const mapRec = new TraceRecorder(model.items, emptyHeapMeta());
  model.visualizeArrayMapping(mapRec);
  const lastMap = mapRec.snapshots[mapRec.snapshots.length - 1].meta.levelMap;
  assert.ok(lastMap);
  assert.equal(lastMap.get(0), 0);
  assert.equal(lastMap.get(1), 1);
  assert.equal(lastMap.get(2), 1);
  assert.equal(lastMap.get(3), 2);
});

test('HeapUtils traversals and HeapSceneCompiler compile tree, null ticks, and contiguous array cells', () => {
  const model = new MinHeapModel([]);
  const silent = { emit() {} };
  for (const v of [8, 15, 22, 30]) model.insert(v, silent);

  const trav = HeapUtils.getTraversals(model.items);
  assert.deepEqual(trav.array, [8, 15, 22, 30]);
  assert.deepEqual(trav.preorder, [8, 15, 30, 22]);
  assert.deepEqual(trav.inorder, [30, 15, 8, 22]);
  assert.deepEqual(trav.postorder, [30, 15, 22, 8]);

  const snap = { state: model.items, meta: emptyHeapMeta(), resolved: HeapLayout.resolve({ state: model.items }) };
  const scene = HeapSceneCompiler.compile({
    snapA: snap,
    snapB: null,
    t: 0,
    rawMorphProgress: 0,
    playbackState: 'IDLE',
    theme: CORE_THEMES.light,
    viewOpts: { showIndices: true, showNulls: true },
    hoveredRecordId: null
  });

  const treeCircles = scene.records.filter(r => r.id.startsWith('heap-tree:'));
  const arrayCells = scene.records.filter(r => r.id.startsWith('heap-arr:') && r.id !== 'heap-arr-labels');
  const nullTicks = scene.backConnectors.filter(c => c.route === 'nullTick');

  assert.equal(treeCircles.length, 4);
  assert.equal(arrayCells.length, 4);
  assert.equal(nullTicks.length, 5);
  assert.equal(scene.guides.length, 3);
});

test('AlgoStruct catalog exposes the apps with relative HTML links', () => {
  const ids = new Set(AlgoStruct.CATALOG.map(a => a.id));
  for (const requiredId of [
    'singly', 'clinkedlist', 'carraylist', 'taskscheduler', 'playlist',
    'arraystack', 'arrayqueue', 'arraylist', 'sortedarrayset',
    'linkedstack', 'linkedqueue', 'linkedlist', 'sortedlinkedset', 'sortedlinkeddictionary',
    'heap', 'leftist', 'maxiphobic', 'bst', 'avl', 'avldictionary',
    'separatechaininggeneric', 'linearprobing'
  ]) {
    assert.ok(ids.has(requiredId), `Missing catalog app ${requiredId}`);
  }
  for (const entry of AlgoStruct.CATALOG) {
    assert.ok(!entry.href.startsWith('/'), `Expected relative href, got ${entry.href}`);
    assert.ok(entry.href.endsWith('.html'));
  }
  for (const [id, title] of [
    ['bst', 'Binary Search Tree'], ['leftist', 'Weight-Biased Leftist'],
    ['linearprobing', 'Linear Probing'], ['sortedarrayset', 'SortedArraySet'],
    ['separatechaininggeneric', 'Separate Chaining']
  ]) {
    assert.ok(AlgoStruct.CATALOG.find(entry => entry.id === id).fullTitle.includes(title));
  }
});

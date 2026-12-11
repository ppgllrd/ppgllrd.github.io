import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const AlgoStruct = loadAlgoStruct([
  'shared/js/families/arrayCommon.js',
  'apps/arraylist/model.js',
  'apps/arraylist/layout.js',
  'apps/arraylist/adapter.js',
  'apps/arraystack/model.js',
  'apps/arraystack/layout.js',
  'apps/arraystack/adapter.js',
  'apps/arrayqueue/model.js',
  'apps/arrayqueue/layout.js',
  'apps/arrayqueue/adapter.js',
  'apps/sortedarrayset/model.js',
  'apps/sortedarrayset/layout.js',
  'apps/sortedarrayset/adapter.js',
  'apps/carraylist/model.js',
  'apps/carraylist/layout.js',
  'apps/carraylist/adapter.js'
]);

const { CORE_THEMES } = AlgoStruct.core;
const { arraylist, arraystack, arrayqueue, sortedarrayset, carraylist } = AlgoStruct.domains;

test('ArrayListModel append, insert shift, delete GC, reallocation, iterate & compile', () => {
  const initial = arraylist.createEmptyState(2);
  let m = new arraylist.ArrayListModel(initial);

  let r = m.append(10);
  assert.deepEqual(r.nextState.values, [10]);
  assert.equal(r.nextState.capacity, 2);

  m = new arraylist.ArrayListModel(r.nextState);
  r = m.append(20);
  assert.deepEqual(r.nextState.values, [10, 20]);

  // Append on full capacity=2 triggers doubling to capacity=4
  m = new arraylist.ArrayListModel(r.nextState);
  r = m.append(30);
  assert.deepEqual(r.nextState.values, [10, 20, 30]);
  assert.equal(r.nextState.capacity, 4);
  assert.ok(r.snapshots.some(s => s.meta.labels?.some(l => l.text === 'old elements')));
  assert.ok(r.snapshots.some(s => s.shouldFit));

  // Prepend emits shift arrows and object boxes
  m = new arraylist.ArrayListModel(r.nextState);
  r = m.insert(0, 5);
  assert.deepEqual(r.nextState.values, [5, 10, 20, 30]);
  assert.ok(r.snapshots.some(s => (s.meta.refArrows || []).length > 0 && (s.meta.objBoxes || []).length > 0));

  // Set, Get, Delete middle & last, Iterate, Clear
  m = new arraylist.ArrayListModel(r.nextState);
  r = m.set(2, 99);
  assert.deepEqual(r.nextState.values, [5, 10, 99, 30]);

  m = new arraylist.ArrayListModel(r.nextState);
  assert.equal(m.get(2).result, 99);

  r = m.deleteAt(1);
  assert.deepEqual(r.nextState.values, [5, 99, 30]);
  assert.equal(r.result, 10);
  assert.ok(r.snapshots.some(s => (s.meta.crossObjectIds || []).length > 0));

  m = new arraylist.ArrayListModel(r.nextState);
  const itRes = m.iterate();
  assert.equal(itRes.result, 3);
  assert.ok(itRes.snapshots.some(s => s.meta.iterators?.[0]?.index === 3));

  const lastSnap = r.snapshots[r.snapshots.length - 1];
  const resolved = arraylist.ArrayListLayout.resolve(lastSnap);
  const scene = arraylist.ArrayListSceneCompiler.compile({
    snapA: { ...lastSnap, resolved },
    snapB: null,
    t: 0,
    rawMorphProgress: 0,
    playbackState: 'IDLE',
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  assert.ok(scene.records.some(rec => rec.id === 'struct:size'));
  assert.ok(scene.records.some(rec => rec.id === 'cell:c0' && rec.interactive));

  const clr = m.clear();
  assert.deepEqual(clr.nextState.values, []);
  assert.equal(clr.nextState.capacity, 4);
});

test('ArrayStackModel push with doubling, top, pop, empty errors, clear & compile labels', () => {
  let m = new arraystack.ArrayStackModel(arraystack.createEmptyState(2));
  assert.equal(m.top().result, null);
  assert.equal(m.pop().result, null);
  assert.equal(m.isEmpty().result, true);

  let st = m.push(11).nextState;
  st = new arraystack.ArrayStackModel(st).push(22).nextState;
  st = new arraystack.ArrayStackModel(st).push(33).nextState;
  assert.deepEqual(st.values, [11, 22, 33]);
  assert.equal(st.capacity, 4);

  m = new arraystack.ArrayStackModel(st);
  assert.equal(m.top().result, 33);
  assert.equal(m.sizeOp().result, 3);
  assert.equal(m.isEmpty().result, false);

  const popRes = m.pop();
  assert.equal(popRes.result, 33);
  assert.deepEqual(popRes.nextState.values, [11, 22]);
  assert.ok(popRes.snapshots.some(s => (s.meta.crossCells || []).includes(2)));

  const snap = popRes.snapshots[popRes.snapshots.length - 1];
  const scene = arraystack.ArrayStackSceneCompiler.compile({
    snapA: { ...snap, resolved: arraystack.ArrayStackLayout.resolve(snap) },
    snapB: null,
    t: 0,
    rawMorphProgress: 0,
    playbackState: 'IDLE',
    theme: CORE_THEMES.dark,
    hoveredRecordId: null
  });
  assert.ok(scene.overlays.some(ov => ov.kind === 'textLabel' && ov.text === 'top'));
  assert.ok(scene.overlays.some(ov => ov.kind === 'textLabel' && ov.text === 'bottom'));

  const cleared = new arraystack.ArrayStackModel(popRes.nextState).clear();
  assert.deepEqual(cleared.nextState.values, []);
  assert.equal(cleared.nextState.capacity, 4);
});

test('ArrayQueueModel circular wrap-around, logical reallocation, dequeue, clear & polyline arrow', () => {
  const sample = arrayqueue.createSampleState(6);
  assert.equal(sample.first > sample.last, true);
  assert.deepEqual(arrayqueue.activeList(sample.storage, sample.first, sample.size, sample.capacity), [5, 9, 7, 2]);

  // Verify wrapped scene compiles circular polyline arrow
  let m = new arrayqueue.ArrayQueueModel(sample);
  const idle = m.buildIdleSnapshot();
  const wrappedScene = arrayqueue.ArrayQueueSceneCompiler.compile({
    snapA: { ...idle, resolved: arrayqueue.ArrayQueueLayout.resolve(idle) },
    snapB: null,
    t: 0,
    rawMorphProgress: 0,
    playbackState: 'IDLE',
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  assert.ok(wrappedScene.connectors.some(c => c.route === 'polyline' && c.id === 'queue:wrapArrow:poly'));
  assert.ok(wrappedScene.overlays.some(ov => ov.kind === 'textLabel' && ov.text === 'first'));
  assert.ok(wrappedScene.overlays.some(ov => ov.kind === 'textLabel' && ov.text === 'last'));

  // Enqueue twice fills capacity=6, third triggers reallocation & linearizes [5,9,7,2,88,77] + 66
  let st = m.enqueue(88).nextState;
  st = new arrayqueue.ArrayQueueModel(st).enqueue(77).nextState;
  const fullOrder = arrayqueue.activeList(st.storage, st.first, st.size, st.capacity);
  assert.deepEqual(fullOrder, [5, 9, 7, 2, 88, 77]);

  const grown = new arrayqueue.ArrayQueueModel(st).enqueue(66);
  assert.equal(grown.nextState.capacity, 12);
  assert.equal(grown.nextState.first, 0);
  assert.equal(grown.nextState.last, 6);
  assert.equal(grown.nextState.size, 7);
  assert.deepEqual(
    arrayqueue.activeList(grown.nextState.storage, grown.nextState.first, grown.nextState.size, grown.nextState.capacity),
    [5, 9, 7, 2, 88, 77, 66]
  );

  // Dequeue removes 5, advances first to 1
  const dq = new arrayqueue.ArrayQueueModel(grown.nextState).dequeue();
  assert.equal(dq.result, 5);
  assert.equal(dq.nextState.first, 1);
  assert.equal(dq.nextState.size, 6);
  assert.equal(new arrayqueue.ArrayQueueModel(dq.nextState).firstOp().result, 9);

  // Clear resets first=0, last=cap-1, size=0
  const clr = new arrayqueue.ArrayQueueModel(dq.nextState).clear();
  assert.equal(clr.nextState.size, 0);
  assert.equal(clr.nextState.first, 0);
  assert.equal(clr.nextState.last, 11);
});

test('SortedArraySetModel binary search, batch insert/delete, contains, iterate & two-pointer Union/Intersection/Difference', () => {
  const sample = sortedarrayset.createSampleState(8); // [2, 6, 11, 15, 21]
  let m = new sortedarrayset.SortedArraySetModel(sample);

  const hit = m.contains(15);
  assert.equal(hit.result, true);
  assert.ok(hit.snapshots.some(s => s.meta.finder?.found === true && s.meta.finder?.index === 3));
  assert.ok(hit.snapshots.some(s => s.meta.searchCompare?.kind === 'match'));

  const miss = m.contains(10);
  assert.equal(miss.result, false);

  // O(1) minimum() and maximum()
  const minRes = m.minimum();
  assert.equal(minRes.result, 2);
  assert.ok(minRes.snapshots.some(s => (s.meta.flashObjects || []).includes(0)));
  assert.deepEqual(minRes.nextState.values, sample.values);
  const minScene = sortedarrayset.SortedArraySetSceneCompiler.compile({
    snapA: { ...minRes.snapshots[0], resolved: sortedarrayset.SortedArraySetLayout.resolve(minRes.snapshots[0]) },
    snapB: null,
    t: 0,
    rawMorphProgress: 0,
    playbackState: 'IDLE',
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  assert.ok(minScene.records.some(r => r.id === 'cell:c0'));

  const maxRes = m.maximum();
  assert.equal(maxRes.result, 21);
  assert.ok(maxRes.snapshots.some(s => (s.meta.flashObjects || []).includes(4) && s.text.includes('21')));
  assert.deepEqual(maxRes.nextState.values, sample.values);
  const maxScene = sortedarrayset.SortedArraySetSceneCompiler.compile({
    snapA: { ...maxRes.snapshots[0], resolved: sortedarrayset.SortedArraySetLayout.resolve(maxRes.snapshots[0]) },
    snapB: null,
    t: 0,
    rawMorphProgress: 0,
    playbackState: 'IDLE',
    theme: CORE_THEMES.dark,
    hoveredRecordId: null
  });
  assert.ok(maxScene.records.some(r => r.id === 'cell:c4'));

  const emptySet = new sortedarrayset.SortedArraySetModel(sortedarrayset.createEmptyState(4));
  assert.equal(emptySet.minimum().result, null);
  assert.equal(emptySet.maximum().result, null);

  // Compile a Finder snapshot in Dark theme
  const finderSnap = hit.snapshots.find(s => (s.meta.searchBoxes || []).length >= 3 && s.meta.searchCompare);
  assert.ok(finderSnap);
  const finderScene = sortedarrayset.SortedArraySetSceneCompiler.compile({
    snapA: { ...finderSnap, resolved: sortedarrayset.SortedArraySetLayout.resolve(finderSnap) },
    snapB: null,
    t: 0,
    rawMorphProgress: 0,
    playbackState: 'IDLE',
    theme: CORE_THEMES.dark,
    hoveredRecordId: null
  });
  assert.ok(finderScene.records.some(r => r.id.startsWith('sb:searchBox:')));
  assert.ok(finderScene.records.some(r => r.id === 'finder:found'));
  assert.ok(finderScene.overlays.some(ov => ov.kind === 'callout'));

  // Batch insert: 15 (existing duplicate -> update), 8, 30, 1 -> sorted [1, 2, 6, 8, 11, 15, 21, 30], plus 40 triggers grow to 16
  let res = m.insertMany([15, 8, 30, 1, 40]);
  assert.deepEqual(res.nextState.values, [1, 2, 6, 8, 11, 15, 21, 30, 40]);
  assert.equal(res.nextState.capacity, 16);

  // Batch delete: 1 (first), 99 (missing), 40 (last), 11 (middle)
  m = new sortedarrayset.SortedArraySetModel(res.nextState);
  res = m.deleteMany([1, 99, 40, 11]);
  assert.deepEqual(res.nextState.values, [2, 6, 8, 15, 21, 30]);

  // Two-pointer Union, Intersection, Difference
  m = new sortedarrayset.SortedArraySetModel({ values: [2, 6, 11, 15, 21], capacity: 8, storage: [2, 6, 11, 15, 21] });
  const uni = m.setOp('Union', [1, 6, 12, 21, 30]);
  assert.deepEqual(uni.nextState.values, [1, 2, 6, 11, 12, 15, 21, 30]);
  assert.equal(uni.nextState.capacity, 8);
  const mergeSnap = uni.snapshots.find(s => s.meta.skipStruct && (s.meta.customObjects || []).length > 0);
  assert.ok(mergeSnap);
  const mergeScene = sortedarrayset.SortedArraySetSceneCompiler.compile({
    snapA: { ...mergeSnap, resolved: sortedarrayset.SortedArraySetLayout.resolve(mergeSnap) },
    snapB: null,
    t: 0,
    rawMorphProgress: 0,
    playbackState: 'IDLE',
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  assert.ok(mergeScene.records.some(r => r.id.startsWith('co:set1:')));
  assert.ok(mergeScene.records.some(r => r.id.startsWith('co:result:')));

  const inter = m.setOp('Intersection', [1, 6, 12, 21, 30]);
  assert.deepEqual(inter.nextState.values, [6, 21]);

  const diff = m.setOp('Difference', [1, 6, 12, 21, 30]);
  assert.deepEqual(diff.nextState.values, [2, 11, 15]);

  // GC crosses appear on a single snapshot and the crossed object disappears in the next snapshot
  for (const snapshots of [
    new sortedarrayset.SortedArraySetModel({ values: [2, 6, 11], capacity: 4, storage: [2, 6, 11] }).insertMany([6]).snapshots,
    new sortedarrayset.SortedArraySetModel({ values: [2, 6, 11], capacity: 4, storage: [2, 6, 11] }).deleteMany([11]).snapshots,
    new sortedarrayset.SortedArraySetModel({ values: [2, 6, 11], capacity: 4, storage: [2, 6, 11] }).deleteMany([6]).snapshots,
    new sortedarrayset.SortedArraySetModel({ values: [2, 6, 11], capacity: 4, storage: [2, 6, 11] }).clear().snapshots
  ]) {
    const gcIndices = snapshots.map((s, idx) => ((s.meta.crossObjectIds || []).length > 0 ? idx : -1)).filter(idx => idx >= 0);
    assert.ok(gcIndices.length > 0);
    for (const idx of gcIndices) {
      const cur = snapshots[idx].meta;
      const next = snapshots[idx + 1]?.meta;
      assert.ok(next, `Missing follow-up snapshot after GC cross at ${idx}`);
      assert.deepEqual(next.crossObjectIds || [], [], `GC cross must not repeat on snapshot ${idx + 1}`);
      for (const crossedId of cur.crossObjectIds) {
        assert.ok(
          !(next.objBoxes || []).some(o => o.id === crossedId),
          `Crossed object ${crossedId} must be removed in snapshot ${idx + 1}`
        );
      }
    }
  }
});

test('SortedArraySet Finder cells are always green and persist until end-of-operation GC cross', () => {
  const compileSnap = (snap, theme) =>
    sortedarrayset.SortedArraySetSceneCompiler.compile({
      snapA: { ...snap, resolved: sortedarrayset.SortedArraySetLayout.resolve(snap) },
      snapB: null,
      t: 0,
      rawMorphProgress: 0,
      playbackState: 'IDLE',
      theme,
      hoveredRecordId: null
    });

  const assertFinderLifecycle = (label, snapshots) => {
    const firstIdx = snapshots.findIndex(s => Boolean(s.meta.finder));
    assert.ok(firstIdx > 0, `${label}: Finder should be created after initial snapshot`);
    const gcIdx = snapshots.length - 2;
    const finalIdx = snapshots.length - 1;

    for (let i = firstIdx; i <= gcIdx; i++) {
      assert.ok(snapshots[i].meta.finder, `${label}: Finder missing at snapshot ${i} (${snapshots[i].text})`);
    }
    assert.equal(Boolean(snapshots[gcIdx].meta.crossFinder), true, `${label}: penultimate snapshot must cross Finder for GC`);
    assert.match(snapshots[gcIdx].text, /GC/i, `${label}: GC snapshot must mention GC`);
    for (let i = 0; i < gcIdx; i++) {
      assert.equal(Boolean(snapshots[i].meta.crossFinder), false, `${label}: crossFinder appeared early at ${i}`);
    }
    assert.equal(snapshots[finalIdx].meta.finder ?? null, null, `${label}: Finder must be absent on final Ready snapshot`);
    assert.equal(Boolean(snapshots[finalIdx].meta.crossFinder), false, `${label}: crossFinder must be cleared on final snapshot`);
  };

  const base = { values: [2, 6, 11], capacity: 4, storage: [2, 6, 11] };
  const full = { values: [2, 6], capacity: 2, storage: [2, 6] };

  const containsHit = new sortedarrayset.SortedArraySetModel(base).contains(6).snapshots;
  const containsMiss = new sortedarrayset.SortedArraySetModel(base).contains(8).snapshots;
  const insertNew = new sortedarrayset.SortedArraySetModel(base).insertMany([5]).snapshots;
  const insertUpdate = new sortedarrayset.SortedArraySetModel(base).insertMany([6]).snapshots;
  const insertRealloc = new sortedarrayset.SortedArraySetModel(full).insertMany([4]).snapshots;
  const deleteMiddle = new sortedarrayset.SortedArraySetModel(base).deleteMany([6]).snapshots;
  const deleteLast = new sortedarrayset.SortedArraySetModel(base).deleteMany([11]).snapshots;
  const deleteMiss = new sortedarrayset.SortedArraySetModel(base).deleteMany([99]).snapshots;

  for (const [label, snaps] of [
    ['contains(hit)', containsHit],
    ['contains(miss)', containsMiss],
    ['insert(new)', insertNew],
    ['insert(update)', insertUpdate],
    ['insert(realloc)', insertRealloc],
    ['delete(middle)', deleteMiddle],
    ['delete(last)', deleteLast],
    ['delete(miss)', deleteMiss]
  ]) {
    assertFinderLifecycle(label, snaps);
  }

  // Both uninitialized (?) and populated Finder cells render in green (theme.NODE_VAL_BG) in light and dark themes
  const uninitSnap = containsHit.find(s => s.meta.finder && s.meta.finder.found == null && s.meta.finder.index == null);
  const popSnap = containsHit.find(s => s.meta.finder && s.meta.finder.found === true && s.meta.finder.index === 1);
  const gcSnap = containsHit[containsHit.length - 2];
  const finalSnap = containsHit[containsHit.length - 1];
  assert.ok(uninitSnap && popSnap);

  for (const theme of [CORE_THEMES.light, CORE_THEMES.dark]) {
    for (const snap of [uninitSnap, popSnap]) {
      const scene = compileSnap(snap, theme);
      const foundRec = scene.records.find(r => r.id === 'finder:found');
      const indexRec = scene.records.find(r => r.id === 'finder:index');
      assert.ok(foundRec && indexRec);
      assert.equal(foundRec.cells[0].fill, theme.NODE_VAL_BG);
      assert.equal(indexRec.cells[0].fill, theme.NODE_VAL_BG);
    }
    const gcScene = compileSnap(gcSnap, theme);
    assert.ok(gcScene.overlays.some(ov => ov.kind === 'cross' && ov.id === 'finder:cross'));
  }

  // Smooth fade-out between GC snapshot and final snapshot
  const midScene = sortedarrayset.SortedArraySetSceneCompiler.compile({
    snapA: { ...gcSnap, resolved: sortedarrayset.SortedArraySetLayout.resolve(gcSnap) },
    snapB: { ...finalSnap, resolved: sortedarrayset.SortedArraySetLayout.resolve(finalSnap) },
    t: 0.425,
    rawMorphProgress: 0.425,
    playbackState: 'PLAYING',
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  const fadingFound = midScene.records.find(r => r.id === 'finder:found');
  assert.ok(fadingFound && fadingFound.alpha > 0 && fadingFound.alpha < 1);
});

function assertFullReallocSequence(name, snapshots, layout, compiler) {
  const hasBothArrays = s => {
    const cells = s.meta?.cells || [];
    return cells.some(c => String(c.id).startsWith('old')) && cells.some(c => String(c.id).startsWith('new'));
  };

  const allocIdx = snapshots.findIndex(s => hasBothArrays(s) && s.meta.arrayPointerId === 'old0');
  const copyIdx = snapshots.findIndex((s, i) => i > allocIdx && hasBothArrays(s) && (s.meta.ghosts || []).length > 0);
  const ptrMoveIdx = snapshots.findIndex(
    (s, i) => i > copyIdx && hasBothArrays(s) && s.meta.arrayPointerId === 'new0' && !s.meta.crossOldArray
  );
  const gcIdx = snapshots.findIndex(
    (s, i) => i > ptrMoveIdx && hasBothArrays(s) && s.meta.arrayPointerId === 'new0' && s.meta.crossOldArray === true
  );
  const moveUpIdx = snapshots.findIndex((s, i) => {
    if (i <= gcIdx) return false;
    const cells = s.meta?.cells || [];
    return (
      cells.length > 0 &&
      !cells.some(c => String(c.id).startsWith('old')) &&
      cells.some(c => c.fromId === 'new0')
    );
  });

  assert.ok(allocIdx >= 0, `${name}: should show old and new arrays simultaneously with pointer on old0`);
  assert.ok(copyIdx > allocIdx, `${name}: should copy elements from old array to new array`);
  assert.ok(ptrMoveIdx > copyIdx, `${name}: should move elements pointer to new0 while both arrays are visible`);
  assert.ok(gcIdx > ptrMoveIdx, `${name}: should mark old array for GC with red cross while both arrays are visible`);
  assert.ok(moveUpIdx > gcIdx, `${name}: should remove old array and slide new array into old array position`);

  const gcSnap = snapshots[gcIdx];
  const gcScene = compiler.compile({
    snapA: { ...gcSnap, resolved: layout.resolve(gcSnap) },
    snapB: null,
    t: 0,
    rawMorphProgress: 0,
    playbackState: 'IDLE',
    theme: CORE_THEMES.light,
    hoveredRecordId: null
  });
  assert.ok(
    gcScene.overlays.some(ov => ov.kind === 'cross' && ov.id === 'cross:oldArray'),
    `${name}: GC snapshot should compile cross:oldArray red cross overlay`
  );
}

test('SortedArraySet expands capacity before running binary search (Finder) on insert', () => {
  const full = { values: [2, 6, 11], capacity: 3, storage: [2, 6, 11] };
  const res = new sortedarrayset.SortedArraySetModel(full).insertMany([8]);
  assert.equal(res.nextState.capacity, 6);
  assert.deepEqual(res.nextState.values, [2, 6, 8, 11]);

  const firstAllocIdx = res.snapshots.findIndex(s => (s.meta.cells || []).some(c => String(c.id).startsWith('new')));
  const lastOldIdx = res.snapshots.findLastIndex(s => (s.meta.cells || []).some(c => String(c.id).startsWith('old')));
  const firstFinderIdx = res.snapshots.findIndex(s => Boolean(s.meta.finder) || (s.meta.searchBoxes || []).length > 0);

  assert.ok(firstAllocIdx >= 0, 'should reallocate');
  assert.ok(firstFinderIdx > lastOldIdx, 'Finder binary search must start after capacity expansion finishes');
});

test('All 5 array apps animate full resize sequence: old+new -> copy -> move pointer -> GC red cross -> move new array up', () => {
  // 1. ArrayList
  const al = new arraylist.ArrayListModel({ values: [1, 2], capacity: 2, storage: [1, 2] }).append(3);
  assertFullReallocSequence('ArrayList', al.snapshots, arraylist.ArrayListLayout, arraylist.ArrayListSceneCompiler);

  // 2. ArrayStack
  const as = new arraystack.ArrayStackModel({ values: [1, 2], capacity: 2, storage: [1, 2] }).push(3);
  assertFullReallocSequence('ArrayStack', as.snapshots, arraystack.ArrayStackLayout, arraystack.ArrayStackSceneCompiler);

  // 3. ArrayQueue (wrapped circular array)
  const aq = new arrayqueue.ArrayQueueModel({
    storage: [3, 1, 2],
    capacity: 3,
    first: 1,
    last: 0,
    size: 3
  }).enqueue(4);
  assertFullReallocSequence('ArrayQueue', aq.snapshots, arrayqueue.ArrayQueueLayout, arrayqueue.ArrayQueueSceneCompiler);

  // 4. SortedArraySet
  const sas = new sortedarrayset.SortedArraySetModel({ values: [2, 6], capacity: 2, storage: [2, 6] }).insertMany([4]);
  assertFullReallocSequence(
    'SortedArraySet',
    sas.snapshots,
    sortedarrayset.SortedArraySetLayout,
    sortedarrayset.SortedArraySetSceneCompiler
  );

  // 5. CArrayList
  const cState = new carraylist.ArrayListState([1, 2], 2, [1, 2]);
  const cModel = new carraylist.ArrayListModel(2);
  cModel.state = cState;
  const cRec = new carraylist.SnapshotRecorder(cState);
  cModel.append(3, cRec);
  const cSnaps = AlgoStruct.core.TraceRecorder.fromMetaSnapshots(cRec.snapshots, { getState: s => s.statsState });
  assertFullReallocSequence('CArrayList', cSnaps, carraylist.CArrayListLayout, carraylist.CArrayListSceneCompiler);
});



import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

function loadSortedLinkedBagRuntime() {
  return loadAlgoStruct([
    'shared/js/core/themes.js',
    'shared/js/core/visualPrimitives.js',
    'shared/js/core/visualComponents.js',
    'shared/js/core/sceneInterpolation.js',
    'shared/js/core/semanticScene.js',
    'shared/js/core/trace.js',
    'shared/js/core/SceneEngine.js',
    'shared/js/ui/icons.js',
    'shared/js/ui/session.js',
    'shared/js/ui/chrome.js',
    'shared/js/appsCatalog.js',
    'apps/sortedlinkedbag/model.js',
    'apps/sortedlinkedbag/layout.js',
    'apps/sortedlinkedbag/adapter.js',
    'apps/sortedlinkedbag/descriptor.js',
    'apps/sortedlinkedbag/app.js'
  ]);
}

function wrapAndResolve(runtime, scenes, state) {
  const layout = runtime.domains.sortedlinkedbag.SortedLinkedBagLayout;
  const wrapped = runtime.core.TraceRecorder.fromMetaSnapshots(scenes, {
    getState: () => state,
    defaultStatus: 'keep'
  });
  return wrapped.map(snap => ({ ...snap, resolved: layout.resolve(snap) }));
}

test('SortedLinkedBag model initializes sorted unique nodes with occurrence counts and total size', () => {
  const runtime = loadSortedLinkedBagRuntime();
  const domain = runtime.domains.sortedlinkedbag;

  const model = domain.createModel();
  assert.deepEqual(model.entries, [
    [10, 2],
    [20, 1],
    [35, 3]
  ]);
  assert.equal(model.totalCount(), 6);

  const nodes = model.baseNodes();
  assert.equal(nodes.length, 3);
  assert.equal(nodes[0].elem, 10);
  assert.equal(nodes[0].count, 2);
  assert.equal(nodes[0].next, nodes[1].id);
  assert.equal(nodes[2].next, null);
});

test('SortedLinkedBag insert increments existing count or adds new sorted node with Finder & GC', () => {
  const runtime = loadSortedLinkedBagRuntime();
  const domain = runtime.domains.sortedlinkedbag;

  const model = domain.createModel();

  // Insert existing element 10 -> count 2 -> 3, bag.size 6 -> 7, no new node added
  model.insert(10);
  assert.deepEqual(model.entries, [
    [10, 3],
    [20, 1],
    [35, 3]
  ]);
  assert.equal(model.totalCount(), 7);
  assert.ok(model.scenes.some(s => s.nodes.some(n => n.elem === 10 && n.flashCount)), 'existing insert must flash count');
  assert.ok(model.scenes.some(s => s.flashSize === true), 'existing insert must flash size');
  assert.ok(model.scenes.some(s => s.finder && s.crossFinder === true), 'Finder must be GC-reclaimed');
  assert.equal(model.scenes[model.scenes.length - 1].finder, undefined);

  // Insert new middle element 25 -> creates new node with count 1 and newNode pointer + GC
  model.insert(25);
  assert.deepEqual(model.entries, [
    [10, 3],
    [20, 1],
    [25, 1],
    [35, 3]
  ]);
  assert.equal(model.totalCount(), 8);
  assert.ok(model.scenes.some(s => s.newNodeVar && s.newNodeVar.label === 'newNode'), 'new node insert must show newNode');
  const gcSnap = model.scenes.find(s => s.crossFinder === true);
  assert.ok(gcSnap && gcSnap.newNodeVar?.cross === true, 'newNode must be crossed with finder on GC');

  // Insert new head and new tail
  model.insert(5);
  model.insert(50);
  assert.deepEqual(model.entries, [
    [5, 1],
    [10, 3],
    [20, 1],
    [25, 1],
    [35, 3],
    [50, 1]
  ]);
  assert.equal(model.totalCount(), 10);
});

test('SortedLinkedBag delete decrements count and removes node only when count reaches 0', () => {
  const runtime = loadSortedLinkedBagRuntime();
  const domain = runtime.domains.sortedlinkedbag;

  const model = domain.createModel();

  // Delete one copy of 10 (count 2 -> 1): node remains!
  model.delete(10);
  assert.deepEqual(model.entries, [
    [10, 1],
    [20, 1],
    [35, 3]
  ]);
  assert.equal(model.totalCount(), 5);
  assert.ok(model.scenes.some(s => s.nodes.some(n => n.elem === 10 && n.flashCount)), 'delete decrement must flash count');
  assert.equal(model.scenes.some(s => s.nodes.some(n => n.flashNodeCross)), false, 'node must stay when count > 0');

  // Delete intermediate 20 (count 1 -> 0): unlinks node with detour, Finder GC before Node GC
  model.delete(20);
  assert.deepEqual(model.entries, [
    [10, 1],
    [35, 3]
  ]);
  assert.equal(model.totalCount(), 4);
  assert.ok(model.scenes.some(s => s.detourPrevId != null), 'intermediate node deletion must emit detour arc');

  const delFinderGcIdx = model.scenes.findIndex(s => s.crossFinder === true);
  const delNodeGcIdx = model.scenes.findIndex(s => s.nodes.some(n => n.elem === 20 && n.flashNodeCross));
  assert.ok(delFinderGcIdx > 0 && delNodeGcIdx > delFinderGcIdx, 'Finder must be GC-crossed before unlinked node is crossed');
  const delFinderGc = model.scenes[delFinderGcIdx];
  assert.ok(delFinderGc.nodes.some(n => n.id === delFinderGc.finder.current), 'finder.current target must exist during Finder GC');

  // Delete absent element -> no change
  model.delete(999);
  assert.deepEqual(model.entries, [
    [10, 1],
    [35, 3]
  ]);
});

test('SortedLinkedBag occurrences, minimum, and maximum use Finder or O(1) first/last pointers', () => {
  const runtime = loadSortedLinkedBagRuntime();
  const domain = runtime.domains.sortedlinkedbag;

  const model = domain.createModel();

  assert.equal(model.occurrences(35), 3);
  assert.ok(model.scenes.some(s => s.text.includes('occurrences(35) -> 3')));
  assert.ok(model.scenes.some(s => s.nodes.some(n => n.elem === 35 && n.flashCount)));
  assert.equal(model.scenes[model.scenes.length - 1].finder, undefined);

  assert.equal(model.occurrences(99), 0);
  assert.ok(model.scenes.some(s => s.text.includes('occurrences(99) -> 0')));

  assert.equal(model.minimum(), 10);
  assert.ok(model.scenes.some(s => s.flashFirst === true));

  assert.equal(model.maximum(), 35);
  assert.ok(model.scenes.some(s => s.flashLast === true));
});

test('SortedLinkedBag iterate yields each element count times using current pointer and copies counter', () => {
  const runtime = loadSortedLinkedBagRuntime();
  const domain = runtime.domains.sortedlinkedbag;

  const model = domain.createModel();
  const yielded = model.iterate();

  assert.deepEqual(yielded, [10, 10, 20, 35, 35, 35]);

  // Verify iterator struct starts uninitialized and exposes both current and copies
  const initSnap = model.scenes.find(
    s => s.iterator && s.iterator.current === domain.UNINITIALIZED && s.iterator.copies === domain.UNINITIALIZED
  );
  assert.ok(initSnap, 'Iterator must start with uninitialized current and copies');

  // Verify for 35 (count=3) that copies steps 3 -> 2 -> 1 -> 0 while pointing to same node before advancing
  const node35 = model.baseNodes().find(n => n.elem === 35);
  const copies35 = model.scenes
    .filter(s => s.iterator && s.iterator.current === node35.id && typeof s.iterator.copies === 'number')
    .map(s => s.iterator.copies);
  assert.ok(copies35.includes(3) && copies35.includes(2) && copies35.includes(1) && copies35.includes(0));

  // Verify completion sets current = null and reclaims iterator via GC
  assert.ok(model.scenes.some(s => s.iterator && s.iterator.current === null));
  assert.ok(model.scenes.some(s => s.iterator && s.iterator.cross === true));
  assert.equal(model.scenes[model.scenes.length - 1].iterator, undefined);
});

test('SortedLinkedBag clear drops references and performs left-to-right GC', () => {
  const runtime = loadSortedLinkedBagRuntime();
  const domain = runtime.domains.sortedlinkedbag;

  const model = domain.createModel();
  model.clear();
  assert.deepEqual(model.entries, []);
  assert.equal(model.totalCount(), 0);
  assert.ok(model.scenes.some(s => s.flashFirst && s.flashLast && s.flashSize));
  assert.ok(model.scenes.some(s => s.nodes.some(n => n.flashNodeCross && n.flashEntryCross)));
});

test('SortedLinkedBag compiles 3-level scenes with green/red count cells, 2-field iterator, and valid SVG in light and dark themes', () => {
  const runtime = loadSortedLinkedBagRuntime();
  const domain = runtime.domains.sortedlinkedbag;
  const compiler = domain.SortedLinkedBagSceneCompiler;

  const model = domain.createModel();
  model.insert(25);
  const insertSnaps = wrapAndResolve(runtime, model.scenes, model.getState());
  model.iterate();
  const iterSnaps = wrapAndResolve(runtime, model.scenes, model.getState());
  model.occurrences(35);
  const occSnaps = wrapAndResolve(runtime, model.scenes, model.getState());
  model.delete(25);
  const delSnaps = wrapAndResolve(runtime, model.scenes, model.getState());

  for (const mode of ['light', 'dark']) {
    const theme = runtime.core.CORE_THEMES[mode];
    const idleScene = compiler.compile({
      snapA: insertSnaps[insertSnaps.length - 1],
      snapB: null,
      t: 1,
      theme,
      hoveredRecordId: null
    });
    for (const n of insertSnaps[insertSnaps.length - 1].resolved.scene.nodes) {
      const entryRec = idleScene.records.find(r => r.id === `entry:${n.id}`);
      const elemBox = idleScene.records.find(r => r.id === `box:key:${n.id}`);
      assert.ok(entryRec && entryRec.cells.length === 2);
      assert.equal(entryRec.cells[0].fill, theme.NODE_PTR_BG);
      assert.equal(entryRec.cells[1].fill, theme.NODE_VAL_BG);
      assert.equal(entryRec.cells[1].textColor, theme.VAL_TEXT);
      assert.equal(entryRec.cells[1].text, String(n.count));
      assert.ok(String(entryRec.cells[1].font).includes('700 28px'), `Expected standard 28px font on count, got ${entryRec.cells[1].font}`);
      assert.ok(elemBox);
      assert.equal(elemBox.cells[0].fill, theme.NODE_VAL_BG);
      assert.equal(elemBox.cells[0].textColor, theme.VAL_TEXT);
      assert.equal(elemBox.cells[0].text, String(n.elem));
      assert.ok(String(elemBox.cells[0].font).includes('700 28px'), `Expected standard 28px font on element, got ${elemBox.cells[0].font}`);
    }

    const activeIterSnap = iterSnaps.find(s => s.resolved.scene.iterator && typeof s.resolved.scene.iterator.copies === 'number');
    const iterScene = compiler.compile({
      snapA: activeIterSnap,
      snapB: null,
      t: 1,
      theme,
      hoveredRecordId: null
    });
    assert.ok(iterScene.records.find(r => r.id === 'iterator:current'));
    const copiesRec = iterScene.records.find(r => r.id === 'val:iterator:copies');
    assert.ok(copiesRec);
    assert.equal(copiesRec.cells[0].fill, theme.NODE_VAL_BG);
    assert.equal(copiesRec.cells[0].textColor, theme.VAL_TEXT);
    assert.equal(copiesRec.cells[0].stroke, theme.NODE_VAL_BG);

    const flashCopiesSnap = iterSnaps.find(s => s.resolved.scene.flashIteratorCopies);
    assert.ok(flashCopiesSnap);
    const flashCopiesScene = compiler.compile({
      snapA: flashCopiesSnap,
      snapB: null,
      t: 1,
      theme,
      hoveredRecordId: null
    });
    const flCopiesRec = flashCopiesScene.records.find(r => r.id === 'val:iterator:copies');
    assert.equal(flCopiesRec.cells[0].stroke, theme.NODE_VAL_BG);
    assert.equal(
      flashCopiesScene.overlays.find(o => o.id === 'fl:it:copies')?.kind,
      'circleFlash',
      'iterator.copies highlight must flash with circleFlash only'
    );

    const flashCountSnap = occSnaps.find(s => (s.resolved.scene.nodes || []).some(n => n.flashCount));
    assert.ok(flashCountSnap);
    const flashCountScene = compiler.compile({
      snapA: flashCountSnap,
      snapB: null,
      t: 1,
      theme,
      hoveredRecordId: null
    });
    const fcNode = flashCountSnap.resolved.scene.nodes.find(n => n.flashCount);
    const fcEntryRec = flashCountScene.records.find(r => r.id === `entry:${fcNode.id}`);
    assert.equal(fcEntryRec.cells[1].stroke, theme.NODE_VAL_BG);
    assert.equal(
      flashCountScene.overlays.find(o => o.id === `fl:count:${fcNode.id}`)?.kind,
      'circleFlash',
      'Entry count highlight must flash with circleFlash only'
    );

    const assertNoNaN = val => {
      if (typeof val === 'number') assert.ok(Number.isFinite(val), 'Non-finite number in scene');
      else if (Array.isArray(val)) val.forEach(assertNoNaN);
      else if (val && typeof val === 'object') Object.values(val).forEach(assertNoNaN);
    };

    const rectsOverlap = (a, b) =>
      !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);

    for (const snaps of [insertSnaps, iterSnaps, occSnaps, delSnaps]) {
      for (let i = 0; i < snaps.length; i++) {
        const nextSnap = i < snaps.length - 1 ? snaps[i + 1] : null;
        const scene = compiler.compile({
          snapA: snaps[i],
          snapB: nextSnap,
          t: nextSnap ? 0.5 : 0,
          theme,
          hoveredRecordId: null
        });
        assert.ok(scene && scene.bounds, 'Compiled scene must include bounds');
        assertNoNaN(scene.bounds);
        assertNoNaN(scene.records);
        assertNoNaN(scene.connectors);
        if (!nextSnap) {
          const boxes = [
            ...(scene.records || []).map(r => ({ id: r.id, x: r.x, y: r.y, w: r.w, h: r.h })),
            ...(scene.pointers || []).map(p => ({ id: p.id, x: p.x, y: p.y, w: p.w, h: p.h }))
          ];
          for (let a = 0; a < boxes.length; a++) {
            for (let b = a + 1; b < boxes.length; b++) {
              assert.equal(
                rectsOverlap(boxes[a], boxes[b]),
                false,
                `Overlap in step ${i}: ${boxes[a].id} overlaps ${boxes[b].id}`
              );
            }
          }
        }
      }
    }
  }
});

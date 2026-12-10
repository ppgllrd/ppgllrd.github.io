import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

function loadSortedLinkedDictRuntime() {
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
    'apps/sortedlinkeddictionary/model.js',
    'apps/sortedlinkeddictionary/layout.js',
    'apps/sortedlinkeddictionary/adapter.js',
    'apps/sortedlinkeddictionary/descriptor.js',
    'apps/sortedlinkeddictionary/app.js'
  ]);
}

function wrapAndResolve(runtime, scenes, state) {
  const layout = runtime.domains.sortedlinkeddictionary.SortedLinkedDictLayout;
  const wrapped = runtime.core.TraceRecorder.fromMetaSnapshots(scenes, {
    getState: () => state,
    defaultStatus: 'keep'
  });
  return wrapped.map(snap => ({ ...snap, resolved: layout.resolve(snap) }));
}

test('SortedLinkedDictionary model initializes with sorted key-value pairs', () => {
  const runtime = loadSortedLinkedDictRuntime();
  const domain = runtime.domains.sortedlinkeddictionary;

  const model = domain.createModel();
  assert.equal(model.pairs.length, 4);
  assert.deepEqual(model.pairs, [
    [10, 'ant'],
    [20, 'fox'],
    [30, 'sun'],
    [50, 'sky']
  ]);
  assert.equal(model.ids.length, 4);

  const nodes = model.baseNodes();
  assert.equal(nodes.length, 4);
  assert.equal(nodes[0].key, 10);
  assert.equal(nodes[0].val, 'ant');
  assert.equal(nodes[0].next, nodes[1].id);
  assert.equal(nodes[3].next, null);
});

test('SortedLinkedDictionary insert maintains sort order, updates existing keys, and cleans up Finder after GC', () => {
  const runtime = loadSortedLinkedDictRuntime();
  const domain = runtime.domains.sortedlinkeddictionary;

  const model = domain.createModel();

  // Update existing key
  model.insert(20, 'wolf');
  assert.equal(model.pairs.length, 4);
  assert.equal(model.pairs[1][1], 'wolf');
  const gcSnap = model.scenes.find(s => s.finder && s.crossFinder === true);
  assert.ok(gcSnap, 'Finder must be marked for GC reclamation at end of insert');
  const lastSnap = model.scenes[model.scenes.length - 1];
  assert.equal(lastSnap.finder, undefined, 'Final idle snapshot must dismiss reclaimed Finder');

  // Insert head
  model.insert(5, 'bee');
  assert.equal(model.pairs[0][0], 5);
  assert.equal(model.pairs[0][1], 'bee');

  // Insert middle -> shows newNode pointer and crosses it alongside finder on GC
  model.insert(25, 'owl');
  assert.deepEqual(model.pairs.map(p => p[0]), [5, 10, 20, 25, 30, 50]);
  assert.ok(model.scenes.some(s => s.newNodeVar && s.newNodeVar.label === 'newNode'), 'insert must show newNode pointer');
  const insertGc = model.scenes.find(s => s.crossFinder === true);
  assert.ok(insertGc && insertGc.newNodeVar?.cross === true, 'newNode pointer must be crossed with finder on GC');
  assert.equal(model.scenes[model.scenes.length - 1].newNodeVar, undefined, 'Final idle snapshot must dismiss newNode');

  // Insert tail
  model.insert(60, 'yak');
  assert.deepEqual(model.pairs.map(p => p[0]), [5, 10, 20, 25, 30, 50, 60]);
});

test('SortedLinkedDictionary delete unlinks node, emits detour for intermediate nodes, and reclaims GC', () => {
  const runtime = loadSortedLinkedDictRuntime();
  const domain = runtime.domains.sortedlinkeddictionary;

  const model = domain.createModel();

  // Delete intermediate key 20 (should emit detour)
  model.delete(20);
  assert.deepEqual(model.pairs.map(p => p[0]), [10, 30, 50]);
  const hasDetour = model.scenes.some(s => s.detourPrevId != null);
  assert.ok(hasDetour, 'Intermediate delete must emit detour arc from previous.next');
  const lastSnap = model.scenes[model.scenes.length - 1];
  assert.equal(lastSnap.finder, undefined, 'Final idle snapshot after delete must dismiss reclaimed Finder');

  // Finder must keep pointing to the deleted node right up to its GC cross step (before node is removed)
  const delFinderGcIdx = model.scenes.findIndex(s => s.crossFinder === true);
  const delNodeGcIdx = model.scenes.findIndex(s => s.nodes.some(n => n.key === 20 && n.flashNodeCross));
  assert.ok(delFinderGcIdx > 0 && delNodeGcIdx > delFinderGcIdx, 'Finder must be GC-crossed before deleted node is crossed/removed');
  const delFinderGc = model.scenes[delFinderGcIdx];
  assert.ok(delFinderGc.nodes.some(n => n.id === delFinderGc.finder.current), 'finder.current target must still exist when finder is GC-crossed');
  assert.ok(delFinderGc.nodes.some(n => n.id === delFinderGc.finder.previous), 'finder.previous target must still exist when finder is GC-crossed');

  // Delete head key 10
  model.delete(10);
  assert.deepEqual(model.pairs.map(p => p[0]), [30, 50]);

  // Delete non-existent key
  model.delete(999);
  assert.deepEqual(model.pairs.map(p => p[0]), [30, 50]);
});

test('SortedLinkedDictionary valueOf and isDefinedAt utilize Finder and highlight results', () => {
  const runtime = loadSortedLinkedDictRuntime();
  const domain = runtime.domains.sortedlinkeddictionary;

  const model = domain.createModel();

  model.valueOf(30);
  assert.ok(model.scenes.find(s => s.text.includes('valueOf(30) -> "sun"')));
  assert.equal(model.scenes[model.scenes.length - 1].finder, undefined);

  model.valueOf(99);
  assert.ok(model.scenes.find(s => s.text.includes('NoSuchElementException')));

  model.isDefinedAt(50);
  assert.ok(model.scenes.find(s => s.text.includes('isDefinedAt(50) -> true')));

  model.isDefinedAt(77);
  assert.ok(model.scenes.find(s => s.text.includes('isDefinedAt(77) -> false')));
});

test('SortedLinkedDictionary iterate and clear work cleanly', () => {
  const runtime = loadSortedLinkedDictRuntime();
  const domain = runtime.domains.sortedlinkeddictionary;

  const model = domain.createModel();
  model.iterate();
  const iterSnaps = model.scenes.filter(s => s.iterator != null);
  assert.ok(iterSnaps.length >= 4, 'Iterator must visit each of the 4 entries');
  assert.equal(model.scenes[model.scenes.length - 1].iterator, undefined);

  model.clear();
  assert.equal(model.pairs.length, 0);
  assert.equal(model.ids.length, 0);
  // clear() must GC nodes one by one from left to right
  const clearCrossKeys = model.scenes
    .map(s => s.nodes.filter(n => n.flashNodeCross).map(n => n.key))
    .filter(keys => keys.length > 0);
  assert.deepEqual(clearCrossKeys, [[10], [20], [30], [50]], 'clear() must cross nodes one-by-one left to right');
});

test('SortedLinkedDictionary compiles valid SceneEngine records for 3-level references, green Finder, GC cross, and interpolation', () => {
  const runtime = loadSortedLinkedDictRuntime();
  const domain = runtime.domains.sortedlinkeddictionary;
  const layout = domain.SortedLinkedDictLayout;
  const compiler = domain.SortedLinkedDictSceneCompiler;
  const themes = runtime.core.CORE_THEMES;

  assert.equal(layout.cameraPolicy.profile, 'horizontalFlow');
  assert.equal(typeof layout.cameraPolicy.defaultBounds, 'function');

  const model = domain.createModel();
  model.showCurrent();
  const [snap] = wrapAndResolve(runtime, model.scenes, model.getState());

  assert.ok(snap.resolved.bounds.hasNodes);
  assert.ok(snap.resolved.bounds.maxX > snap.resolved.bounds.minX);
  assert.ok(snap.resolved.bounds.maxY > snap.resolved.bounds.minY);
  assert.equal(snap.resolved.scene.nodes.length, 4);

  for (const mode of ['light', 'dark']) {
    const theme = themes[mode];
    const scene = compiler.compile({
      snapA: snap,
      snapB: null,
      t: 1,
      theme,
      hoveredRecordId: null
    });

    assert.ok(scene.records.length > 0);
    assert.ok(scene.connectors.length > 0);
    assert.ok(scene.dots.length > 0);

    // Every record must conform to SceneEngine recordBox schema (with cells array)
    for (const r of scene.records) {
      assert.ok(Array.isArray(r.cells) && r.cells.length > 0, `Record ${r.id} missing cells array`);
    }

    // Verify main dict struct (first, last, size) + AVLDictionary metadata color
    const firstRec = scene.records.find(r => r.id === 'ptr:dict:first');
    const lastRec = scene.records.find(r => r.id === 'ptr:dict:last');
    const sizeRec = scene.records.find(r => r.id === 'val:dict:size');
    assert.ok(firstRec && lastRec && sizeRec, 'dict struct must expose first, last, and size');
    assert.equal(firstRec.cells[0].fill, theme.NODE_PTR_BG);
    assert.equal(lastRec.cells[0].fill, theme.NODE_PTR_BG);
    assert.equal(sizeRec.cells[0].fill, theme.NODE_VAL_BG);
    assert.equal(sizeRec.cells[0].textColor, theme.VAL_TEXT);
    assert.ok(scene.connectors.find(c => c.id === 'struct:first:arrow'), 'dict.first arrow missing');
    assert.ok(scene.connectors.find(c => c.id === 'struct:last:arrow'), 'dict.last arrow missing');

    // Every cell must be borderless (stroke omitted or equal to fill)
    for (const r of scene.records) {
      for (const cell of r.cells) {
        assert.ok(
          cell.stroke == null || cell.stroke === cell.fill || cell.stroke === theme.TRANSPARENT,
          `Cell in record ${r.id} has visible border stroke=${cell.stroke} fill=${cell.fill}`
        );
      }
    }

    // Verify 3-level Node -> Entry -> (Key, Value) records, AVLDictionary colors & connectors
    for (const n of snap.resolved.scene.nodes) {
      const nodeRec = scene.records.find(r => r.id === `node:${n.id}`);
      const entryRec = scene.records.find(r => r.id === `entry:${n.id}`);
      const keyBox = scene.records.find(r => r.id === `box:key:${n.id}`);
      const valBox = scene.records.find(r => r.id === `box:val:${n.id}`);

      assert.ok(nodeRec && nodeRec.cells.length === 2, `Node ${n.id} must have 2 pointer cells [elem|next]`);
      assert.equal(nodeRec.cells[0].fill, theme.STRUCT_ELEM_PTR_BG);
      assert.equal(nodeRec.cells[1].fill, theme.NODE_PTR_BG);
      assert.ok(entryRec && entryRec.cells.length === 2, `Entry ${n.id} must have 2 pointer cells [key|val]`);
      assert.equal(entryRec.cells[0].fill, theme.NODE_PTR_BG);
      assert.equal(entryRec.cells[1].fill, theme.NODE_PTR_BG);
      assert.ok(keyBox, `Key box ${n.id} missing`);
      assert.equal(keyBox.cells[0].fill, theme.NODE_VAL_BG);
      assert.equal(keyBox.cells[0].textColor, theme.VAL_TEXT);
      assert.ok(valBox, `Value box ${n.id} missing`);
      assert.equal(valBox.cells[0].fill, theme.DICT_VAL_BG);
      assert.equal(valBox.cells[0].textColor, theme.DICT_VAL_TEXT);
      assert.equal(valBox.cells[0].text, String(n.val), 'Value box text must not include quotes');

      assert.ok(scene.connectors.find(c => c.id === `conn:elem:${n.id}`), `Arrow node.elem -> Entry ${n.id} missing`);
      assert.ok(scene.connectors.find(c => c.id === `conn:entryKey:${n.id}`), `Arrow entry.key -> Key ${n.id} missing`);
      assert.ok(scene.connectors.find(c => c.id === `conn:entryVal:${n.id}`), `Arrow entry.val -> Value ${n.id} missing`);
      assert.ok(scene.dots.find(d => d.id === `node:${n.id}:nextDot`), `Next pointer dot missing for node ${n.id}`);
    }
  }

  // Verify Finder found cell is ALWAYS green (both uninitialized and evaluated) + borderless + GC cross + morph interpolation
  model.insert(25, 'owl');
  const resolvedSnaps = wrapAndResolve(runtime, model.scenes, model.getState());

  const uninitFinderSnap = resolvedSnaps.find(s => s.resolved.scene.finder && s.resolved.scene.finder.found === null);
  const evalFinderSnap = resolvedSnaps.find(s => s.resolved.scene.finder && s.resolved.scene.finder.found !== null);
  const gcFinderSnap = resolvedSnaps.find(s => s.resolved.scene.crossFinder === true);
  assert.ok(uninitFinderSnap && evalFinderSnap && gcFinderSnap);

  for (const fs of [uninitFinderSnap, evalFinderSnap]) {
    const fScene = compiler.compile({ snapA: fs, snapB: null, t: 1, theme: themes.light, hoveredRecordId: null });
    const foundRec = fScene.records.find(r => r.id === 'val:finder:found');
    assert.ok(foundRec, 'Finder found record missing');
    assert.equal(foundRec.cells[0].fill, themes.light.NODE_VAL_BG, 'Finder found cell must ALWAYS be green');
    for (const r of fScene.records) {
      for (const cell of r.cells) {
        assert.ok(cell.stroke == null || cell.stroke === cell.fill || cell.stroke === themes.light.TRANSPARENT);
      }
    }
  }

  const gcScene = compiler.compile({ snapA: gcFinderSnap, snapB: null, t: 1, theme: themes.light, hoveredRecordId: null });
  assert.ok(gcScene.overlays.some(o => o.kind === 'cross'), 'GC cross overlay missing on crossFinder snapshot');
  assert.equal(gcScene.animated, true);

  // Mid-transition interpolation smoke check
  const midScene = compiler.compile({
    snapA: resolvedSnaps[0],
    snapB: resolvedSnaps[1],
    t: 0.5,
    theme: themes.light,
    hoveredRecordId: null
  });
  assert.ok(midScene.records.length > 0);
});

test('SortedLinkedDictionary maintains lastId across insert/delete/clear/random and supports O(1) minimum/maximum', () => {
  const runtime = loadSortedLinkedDictRuntime();
  const domain = runtime.domains.sortedlinkeddictionary;
  const compiler = domain.SortedLinkedDictSceneCompiler;
  const themes = runtime.core.CORE_THEMES;

  assert.equal(domain.descriptor.drawerTitle, 'Inspector');
  assert.ok(domain.descriptor.helpSections.length >= 3);
  for (const sec of domain.descriptor.helpSections) {
    assert.equal(sec.body, undefined, `Help section "${sec.title}" must use paragraphs/bullets instead of body`);
    assert.ok(
      (Array.isArray(sec.paragraphs) && sec.paragraphs.length > 0) ||
        (Array.isArray(sec.bullets) && sec.bullets.length > 0),
      `Help section "${sec.title}" must have non-empty paragraphs or bullets`
    );
  }

  const model = domain.createModel();
  assert.deepEqual(model.minimum(), [10, 'ant']);
  assert.ok(model.scenes.some(s => s.flashFirst && (s.greenRefs || []).includes('first')));
  assert.ok(model.scenes.some(s => s.text.includes('minimum() -> (10, "ant")')));

  assert.deepEqual(model.maximum(), [50, 'sky']);
  assert.ok(model.scenes.some(s => s.flashLast && (s.greenRefs || []).includes('last')));
  assert.ok(model.scenes.some(s => s.text.includes('maximum() -> (50, "sky")')));

  // Insert tail updates dict.last with flashLast and renders newNode in cyan (NODE_PTR_BG)
  model.insert(80, 'yak');
  assert.ok(model.scenes.some(s => s.flashLast === true), 'Tail insert must flash dict.last');
  const newNodeSnap = wrapAndResolve(runtime, model.scenes, model.getState()).find(
    s => s.resolved.scene.newNodeVar && !s.resolved.scene.newNodeVar.cross
  );
  assert.ok(newNodeSnap, 'Insert must produce a snapshot with newNodeVar');
  const newNodeScene = compiler.compile({
    snapA: newNodeSnap,
    snapB: null,
    t: 1,
    theme: themes.light,
    hoveredRecordId: null
  });
  const newNodePtr = newNodeScene.pointers.find(p => p.id === 'ptr:newNode');
  assert.ok(newNodePtr, 'ptr:newNode pointer must be rendered');
  assert.equal(newNodePtr.fill, themes.light.NODE_PTR_BG, 'newNode cell must be cyan (NODE_PTR_BG)');
  assert.equal(model.scenes[model.scenes.length - 1].lastId, model.ids[model.ids.length - 1]);
  assert.deepEqual(model.maximum(), [80, 'yak']);

  // Delete tail updates dict.last to previous node
  model.delete(80);
  assert.ok(model.scenes.some(s => s.flashLast === true), 'Tail delete must flash dict.last');
  assert.equal(model.scenes[model.scenes.length - 1].lastId, model.ids[model.ids.length - 1]);
  assert.deepEqual(model.maximum(), [50, 'sky']);

  // Iterator starts uninitialized, flashes iterator.current, visits pairs, ends at null
  model.iterate();
  assert.ok(model.scenes.some(s => s.iterator && s.iterator.target === domain.UNINITIALIZED));
  assert.ok(model.scenes.some(s => s.flashIteratorCurrent === true));
  assert.ok(model.scenes.some(s => s.iterator && s.iterator.target === null));
  const iterFlashSnaps = wrapAndResolve(runtime, model.scenes, model.getState()).filter(
    s => s.resolved.scene.flashIteratorCurrent
  );
  assert.ok(iterFlashSnaps.length > 0);
  const iterScene = compiler.compile({
    snapA: iterFlashSnaps[0],
    snapB: null,
    t: 1,
    theme: themes.light,
    hoveredRecordId: null
  });
  assert.equal(iterScene.animated, true);
  const iterCurPtr = iterScene.pointers.find(p => p.id === 'ptr:iterator:current');
  assert.ok(iterCurPtr, 'Iterator current pointer missing');
  assert.equal(iterCurPtr.labelPosition, 'bottom', 'Iterator current label must be placed below the cell');
  assert.ok(iterCurPtr.labelOffsetY > iterCurPtr.h, 'Iterator current label offsetY must be below cell height');

  // Clear resets both firstId and lastId
  model.clear();
  const clearEnd = model.scenes[model.scenes.length - 1];
  assert.equal(clearEnd.firstId, null);
  assert.equal(clearEnd.lastId, null);
  assert.equal(model.minimum(), null);
  assert.equal(model.maximum(), null);

  // Insert into empty sets both firstId and lastId to the single node
  model.insert(42, 'bee');
  assert.ok(model.scenes.some(s => s.flashFirst));
  assert.ok(model.scenes.some(s => s.flashLast));
  const singleEnd = model.scenes[model.scenes.length - 1];
  assert.equal(singleEnd.firstId, singleEnd.lastId);
  assert.deepEqual(model.minimum(), [42, 'bee']);
  assert.deepEqual(model.maximum(), [42, 'bee']);

  // Delete sole node clears both firstId and lastId
  model.delete(42);
  const emptyEnd = model.scenes[model.scenes.length - 1];
  assert.equal(emptyEnd.firstId, null);
  assert.equal(emptyEnd.lastId, null);
});

test('SortedLinkedDictionary compiles every operation without crashes and without record/pointer overlaps', () => {
  const runtime = loadSortedLinkedDictRuntime();
  const domain = runtime.domains.sortedlinkeddictionary;
  const compiler = domain.SortedLinkedDictSceneCompiler;
  const theme = runtime.core.CORE_THEMES.light;

  const rectsOverlap = (a, b) =>
    !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);

  const model = domain.createModel();
  const ops = [
    ['insert head', () => model.insert(5, 'bee')],
    ['insert dup', () => model.insert(20, 'wolf')],
    ['insert mid', () => model.insert(25, 'owl')],
    ['insert tail', () => model.insert(99, 'yak')],
    ['valueOf head', () => model.valueOf(5)],
    ['valueOf mid', () => model.valueOf(25)],
    ['valueOf missing', () => model.valueOf(999)],
    ['isDefinedAt', () => model.isDefinedAt(50)],
    ['minimum', () => model.minimum()],
    ['maximum', () => model.maximum()],
    ['iterate', () => model.iterate()],
    ['delete head', () => model.delete(5)],
    ['delete mid', () => model.delete(25)],
    ['delete tail', () => model.delete(99)],
    ['delete missing', () => model.delete(77)],
    ['clear', () => model.clear()],
    ['insert empty', () => model.insert(42, 'cat')],
    ['iterate single', () => model.iterate()],
    ['delete single', () => model.delete(42)],
    ['valueOf empty', () => model.valueOf(1)],
    ['random', () => model.random()]
  ];

  for (const [name, fn] of ops) {
    model.scenes = [];
    fn();
    const snaps = wrapAndResolve(runtime, model.scenes, model.getState());
    for (let i = 0; i < snaps.length; i++) {
      const sc = compiler.compile({ snapA: snaps[i], snapB: null, t: 1, theme, hoveredRecordId: null });
      const boxes = [
        ...(sc.records || []).map(r => ({ id: r.id, x: r.x, y: r.y, w: r.w, h: r.h })),
        ...(sc.pointers || []).map(p => ({ id: p.id, x: p.x, y: p.y, w: p.w, h: p.h }))
      ];
      for (let a = 0; a < boxes.length; a++) {
        for (let b = a + 1; b < boxes.length; b++) {
          assert.equal(
            rectsOverlap(boxes[a], boxes[b]),
            false,
            `Overlap in "${name}" step ${i}: ${boxes[a].id} overlaps ${boxes[b].id}`
          );
        }
      }
      if (i + 1 < snaps.length) {
        for (const t of [0.25, 0.5, 0.75, 0.96]) {
          compiler.compile({ snapA: snaps[i], snapB: snaps[i + 1], t, theme, hoveredRecordId: null });
        }
      }
    }
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function loadRuntime() {
  const sandbox = {
    console,
    Math,
    Date,
    Number,
    String,
    Array,
    Object,
    Set,
    Map,
    Boolean,
    RegExp,
    Error,
    JSON,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    performance: { now: () => 0 },
    setTimeout,
    clearTimeout,
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    devicePixelRatio: 1
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);

  const files = [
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
    'apps/twothreetree/model.js',
    'apps/twothreetree/layout.js',
    'apps/twothreetree/adapter.js',
    'apps/twothreetree/descriptor.js',
    'apps/twothreetree/app.js'
  ];

  for (const rel of files) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    vm.runInContext(code, sandbox, { filename: rel });
  }
  return sandbox.AlgoStruct;
}

function makeMockCanvas() {
  const noop = () => {};
  const ctx = {
    save: noop,
    restore: noop,
    translate: noop,
    scale: noop,
    rotate: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    arcTo: noop,
    rect: noop,
    roundRect: noop,
    fill: noop,
    stroke: noop,
    clip: noop,
    clearRect: noop,
    fillRect: noop,
    strokeRect: noop,
    fillText: noop,
    strokeText: noop,
    setLineDash: noop,
    measureText: txt => ({ width: String(txt || '').length * 8 })
  };
  return {
    width: 1200,
    height: 700,
    style: {},
    parentElement: {
      clientWidth: 1200,
      clientHeight: 700,
      getBoundingClientRect: () => ({ width: 1200, height: 700, left: 0, top: 0 })
    },
    getContext: () => ctx,
    addEventListener: noop,
    removeEventListener: noop,
    getBoundingClientRect: () => ({ width: 1200, height: 700, left: 0, top: 0 })
  };
}

test('TwoThreeTree maintains strict 2-3 balance invariants across inserts, deletes, duplicates, and stress tests', () => {
  const AlgoStruct = loadRuntime();
  const domain = AlgoStruct.domains.twothreetree;
  const { TwoThreeTree, validateTree, collectTraversals } = domain;

  // Deterministic PRNG
  let seed = 1337;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const tree = new TwoThreeTree(null);
  const expected = new Set();

  // Stress test: 60 random inserts (with duplicates)
  for (let i = 0; i < 60; i++) {
    const val = Math.floor(rng() * 120);
    const added = tree.insert(val, null);
    assert.equal(added, !expected.has(val));
    expected.add(val);

    const check = validateTree(tree.root);
    assert.equal(check.valid, true, `Tree invalid after insert(${val})`);
    assert.equal(check.keys, expected.size);
    const trav = collectTraversals(tree.root);
    const sorted = [...expected].sort((a, b) => a - b).join(', ');
    assert.equal(trav.inorder, sorted);
  }

  // Search checks
  for (const val of expected) {
    assert.equal(tree.search(val, null), true);
  }
  assert.equal(tree.search(999, null), false);

  // Stress test: delete all keys in shuffled order
  const order = [...expected];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }

  for (const val of order) {
    assert.equal(tree.delete(val, null), true);
    expected.delete(val);
    const check = validateTree(tree.root);
    assert.equal(check.valid, true, `Tree invalid after delete(${val})`);
    assert.equal(check.keys, expected.size);
  }
  assert.equal(tree.root, null);
});

test('TwoThreeTree presets emit animated overflow, split, borrow, merge, swap, and collapse choreography', () => {
  const AlgoStruct = loadRuntime();
  const domain = AlgoStruct.domains.twothreetree;
  const { TwoThreeTree, PRESETS, validateTree, emptyMeta } = domain;

  const runPreset = preset => {
    const tree = new TwoThreeTree(null);
    for (const v of preset.setup) tree.insert(v, null);
    const rec = new AlgoStruct.core.TraceRecorder(tree.root, emptyMeta(), '', 0, { getLayoutKey: s => s });
    if (preset.op === 'insert') tree.insert(preset.val, rec);
    else tree.delete(preset.val, rec);
    assert.equal(validateTree(tree.root).valid, true);
    return rec.snapshots;
  };

  const splitSnaps = runPreset(PRESETS.split);
  assert.ok(splitSnaps.some(s => s.meta.eventKind === 'overflow'));
  assert.ok(splitSnaps.some(s => s.meta.eventKind === 'split' && s.meta.splitInfo && !s.meta.splitInfo.isNewRoot));

  const cascadeSnaps = runPreset(PRESETS.cascade);
  assert.ok(cascadeSnaps.some(s => s.meta.splitInfo && s.meta.splitInfo.isNewRoot));

  const borrowSnaps = runPreset(PRESETS.borrow);
  assert.ok(borrowSnaps.some(s => s.meta.eventKind === 'borrow' && s.meta.borrowInfo));

  const mergeSnaps = runPreset(PRESETS.merge);
  assert.ok(mergeSnaps.some(s => s.meta.eventKind === 'merge' && s.meta.mergeInfo));
  assert.ok(!mergeSnaps.some(s => s.meta.eventKind === 'collapse'));

  const collapseSnaps = runPreset(PRESETS.collapse);
  assert.ok(collapseSnaps.some(s => s.meta.eventKind === 'collapse' && s.meta.collapseRootId !== null));

  // Internal delete emits inorder successor swap
  const tree = new TwoThreeTree(null);
  for (const v of [40, 20, 60, 10, 30, 50, 70]) tree.insert(v, null);
  const rec = new AlgoStruct.core.TraceRecorder(tree.root, emptyMeta(), '', 0, { getLayoutKey: s => s });
  tree.delete(40, rec);
  assert.ok(rec.snapshots.some(s => s.meta.eventKind === 'swap' && s.meta.swapInfo));
  assert.equal(validateTree(tree.root).valid, true);
});

test('TwoThreeSceneCompiler matches BST/AVL visuals, animates cleanly without split/merge overlap, and exports clean SVG', () => {
  const AlgoStruct = loadRuntime();
  const domain = AlgoStruct.domains.twothreetree;
  const app = AlgoStruct.getApp('twothreetree');
  assert.ok(app);
  assert.equal(app.initialViewOpts.showNulls, true, 'Nulls must be ON by default');

  const light = AlgoStruct.core.CORE_THEMES.light;

  // Empty logical tree must render as a blank canvas
  const emptySnap = {
    state: null,
    meta: domain.emptyMeta(),
    resolved: domain.TwoThreeLayout.resolve({ state: null }, { structView: false, showNulls: true })
  };
  const emptyLogical = domain.TwoThreeSceneCompiler.compile({
    snapA: emptySnap,
    snapB: null,
    t: 0,
    theme: light,
    viewOpts: { structView: false, showNulls: true }
  });
  assert.equal(emptyLogical.records.length, 0);
  assert.equal(emptyLogical.overlays.length, 0);

  // Empty struct view renders only root pointer
  const emptyStructSnap = {
    state: null,
    meta: domain.emptyMeta(),
    resolved: domain.TwoThreeLayout.resolve({ state: null }, { structView: true, showNulls: true })
  };
  const emptyStruct = domain.TwoThreeSceneCompiler.compile({
    snapA: emptyStructSnap,
    snapB: null,
    t: 0,
    theme: light,
    viewOpts: { structView: true, showNulls: true }
  });
  assert.equal(emptyStruct.pointers.length, 1);

  for (const themeName of ['light', 'dark']) {
    const theme = AlgoStruct.core.CORE_THEMES[themeName];
    for (const structView of [false, true]) {
      const viewOpts = { structView, showNulls: true };
      for (const presetKey of ['split', 'cascade', 'borrow', 'merge', 'collapse']) {
        const preset = domain.PRESETS[presetKey];
        const tree = new domain.TwoThreeTree(null);
        for (const v of preset.setup) tree.insert(v, null);
        const rec = new AlgoStruct.core.TraceRecorder(tree.root, domain.emptyMeta(), '', 0, { getLayoutKey: s => s });
        if (preset.op === 'insert') tree.insert(preset.val, rec);
        else tree.delete(preset.val, rec);

        const resolvedSnaps = rec.snapshots.map(s => ({
          ...s,
          resolved: domain.TwoThreeLayout.resolve(s, viewOpts)
        }));

        for (let i = 1; i < resolvedSnaps.length; i++) {
          const snapA = resolvedSnaps[i - 1];
          const snapB = resolvedSnaps[i];
          const compiled = domain.TwoThreeSceneCompiler.compile({
            snapA,
            snapB,
            t: 0.5,
            rawMorphProgress: 0.5,
            playbackState: 'MORPH',
            theme,
            viewOpts,
            hoveredRecordId: null
          });
          assert.ok(Array.isArray(compiled.records) && compiled.records.length > 0);
          assert.ok(compiled.guides.length > 0, 'Right-side dashed level guides must be emitted');

          // Zero overlapping split origin box with split children
          if (snapB.meta.splitInfo) {
            const originId = `node:${snapB.meta.splitInfo.originId}`;
            assert.ok(!compiled.records.some(r => r.id === originId), 'Split origin must not overlap split children');
            assert.ok(
              compiled.records.some(r => r.id === `fly:${snapB.meta.splitInfo.promotedVal}` && r.shape === 'circle'),
              'Promoted key must fly as a borderless circle'
            );
          }

          // Zero overlapping merged box with departing siblings at t=0.4 / t=0.6
          if (snapB.meta.mergeInfo) {
            const early = domain.TwoThreeSceneCompiler.compile({
              snapA,
              snapB,
              t: 0.35,
              rawMorphProgress: 0.35,
              playbackState: 'MORPH',
              theme,
              viewOpts,
              hoveredRecordId: null
            });
            assert.ok(!early.records.some(r => r.id === `node:${snapB.meta.mergeInfo.mergedId}`));
            const late = domain.TwoThreeSceneCompiler.compile({
              snapA,
              snapB,
              t: 0.75,
              rawMorphProgress: 0.75,
              playbackState: 'MORPH',
              theme,
              viewOpts,
              hoveredRecordId: null
            });
            assert.ok(late.records.some(r => r.id === `node:${snapB.meta.mergeInfo.mergedId}`));
            for (const fid of snapB.meta.mergeInfo.fromIds) {
              assert.ok(!late.records.some(r => r.id === `node:${fid}`));
            }
          }

          // Insert descent must draw BST/AVL floating ghost probe circle
          if (preset.op === 'insert' && snapB.meta.floating && !snapB.meta.floating.pillOnly) {
            assert.ok(
              compiled.records.some(r => r.id === 'floating:node' && r.shape === 'circle'),
              'Insert must show floating ghost probe node'
            );
          }

          // Logical view: 2-nodes are borderless circles, null ticks use route 'nullTick', 3-nodes borderless
          if (!structView) {
            assert.ok(compiled.backConnectors.some(c => c.route === 'nullTick'), 'Logical view must draw T-bar null ticks');
            for (const r of compiled.records) {
              assert.ok(Number.isFinite(r.x) && Number.isFinite(r.y));
              if (r.shape === 'circle') {
                if (r.id === 'floating:node') {
                  assert.equal(r.stroke, r.fill, 'Floating probe stroke must match fill');
                } else {
                  assert.equal(r.lineWidth, 0, 'Circle nodes must be borderless');
                }
              } else if (Array.isArray(r.cells)) {
                for (const c of r.cells) assert.equal(c.lineWidth || 0, 0, 'Capsule cells must be borderless');
              }
            }
          } else {
            assert.ok(compiled.dots.length > 0, 'Struct view must render null/pointer dots like BST/AVL');
          }
        }
      }

      // Export SVG via SceneEngine
      const canvas = makeMockCanvas();
      const engine = new AlgoStruct.core.SceneEngine(canvas, {
        theme,
        layoutEngine: app.layoutEngine,
        sceneCompiler: app.sceneCompiler,
        viewOpts
      });
      const init = app.buildInitial();
      engine.snapshots = engine.resolveAllSnapshots(init.snapshots);
      engine.currentSnapshotIndex = engine.snapshots.length - 1;
      const svg = engine.exportSvg();
      assert.ok(svg.includes('<svg') && svg.includes('</svg>'));
      assert.ok(svg.includes('>50<') && svg.includes('>20<') && svg.includes('>70<'));
      assert.ok(!svg.includes('NaN'), `SVG contains NaN (${themeName}, structView=${structView})`);
      engine.destroy();
    }
  }
});

test('TwoThreeTree supports Min, Max, InOrder ribbon, stats, and copy-on-click', () => {
  const AlgoStruct = loadRuntime();
  const domain = AlgoStruct.domains.twothreetree;
  const app = AlgoStruct.getApp('twothreetree');
  const init = app.buildInitial();
  const stats = app.getStats(init.state);
  assert.ok(stats.metaText.includes('Keys: 9'));
  assert.ok(stats.rows.some(r => r.label === 'Inorder (Sorted)' && r.value === '10, 20, 25, 30, 40, 50, 60, 70, 80'));

  const tree = new domain.TwoThreeTree(init.state);
  const minRec = new AlgoStruct.core.TraceRecorder(tree.root, domain.emptyMeta(), '', 0, { getLayoutKey: s => s });
  assert.equal(tree.findMin(minRec), 10);
  assert.ok(minRec.snapshots.some(s => s.meta.keyHighlights.get(s.meta.keyHighlights.keys().next().value) === 'FOUND'));

  const maxRec = new AlgoStruct.core.TraceRecorder(tree.root, domain.emptyMeta(), '', 0, { getLayoutKey: s => s });
  assert.equal(tree.findMax(maxRec), 80);

  const inRec = new AlgoStruct.core.TraceRecorder(tree.root, domain.emptyMeta(), '', 0, { getLayoutKey: s => s });
  const seq = tree.inOrderTraversal(inRec);
  assert.deepEqual([...seq], [10, 20, 25, 30, 40, 50, 60, 70, 80]);
  assert.ok(inRec.snapshots.some(s => s.meta.sequence.length === 9));

  let copied = null;
  let statusMsg = '';
  app.onRecordClick(
    { value: 40 },
    { setStatus: m => { statusMsg = m; } },
    { setInputValue: v => { copied = v; } }
  );
  assert.equal(copied, '40');
  assert.ok(statusMsg.includes('40'));
});

test('TwoThreeTree fixes: static delete search, single-key Min/Max, no duplicate root/ghost, purple struct refs, and 3-node per-key clicks', () => {
  const AlgoStruct = loadRuntime();
  const domain = AlgoStruct.domains.twothreetree;
  const { TwoThreeTree, PRESETS, emptyMeta, TwoThreeLayout, TwoThreeSceneCompiler } = domain;
  const theme = AlgoStruct.core.CORE_THEMES.light;

  const findThreeNodeLeaf = node => {
    if (!node) return null;
    if (node.children.length === 0 && node.keys.length === 2) return node;
    for (const c of node.children) {
      const hit = findThreeNodeLeaf(c);
      if (hit) return hit;
    }
    return null;
  };

  // 1. Min & Max landing on a 3-node leaf must highlight ONLY the min/max key, never the whole node
  const minMaxTree = new TwoThreeTree(null);
  for (const v of [40, 20, 60, 10, 30, 50, 70, 15, 75]) minMaxTree.insert(v, null);
  const leftLeaf = findThreeNodeLeaf(minMaxTree.root);
  assert.ok(leftLeaf && leftLeaf.keys[0] === 10 && leftLeaf.keys[1] === 15);

  const minRec = new AlgoStruct.core.TraceRecorder(minMaxTree.root, emptyMeta(), '', 0, { getLayoutKey: s => s });
  assert.equal(minMaxTree.findMin(minRec), 10);
  const minFoundSnap = minRec.snapshots.find(s => s.meta.keyHighlights.get(`${leftLeaf.id}:10`) === 'FOUND');
  assert.ok(minFoundSnap, 'Min must highlight only key 10');
  assert.ok(!minFoundSnap.meta.highlights.has(leftLeaf.id), 'Min must not highlight the entire 3-node');
  assert.ok(!minFoundSnap.meta.keyHighlights.has(`${leftLeaf.id}:15`), 'Min must not highlight sibling key 15');

  const maxRec = new AlgoStruct.core.TraceRecorder(minMaxTree.root, emptyMeta(), '', 0, { getLayoutKey: s => s });
  assert.equal(minMaxTree.findMax(maxRec), 75);
  const maxFoundSnap = maxRec.snapshots.find(s => s.meta.keyHighlights.size > 0);
  assert.ok(maxFoundSnap, 'Max must emit a FOUND keyHighlight snapshot');
  const rightLeaf = [...maxFoundSnap.meta.keyHighlights.keys()].map(k => k.split(':')[0])[0];
  assert.ok(maxFoundSnap.meta.keyHighlights.get(`${rightLeaf}:75`) === 'FOUND', 'Max must highlight key 75');
  assert.ok(!maxFoundSnap.meta.highlights.has(Number(rightLeaf)) && !maxFoundSnap.meta.highlights.has(rightLeaf), 'Max must not highlight the entire 3-node');
  assert.equal(maxFoundSnap.meta.keyHighlights.size, 1, 'Max must highlight strictly one key');

  // 2. Delete search phase shares identical state reference and produces zero node motion
  const delTree = new TwoThreeTree(null);
  for (const v of PRESETS.merge.setup) delTree.insert(v, null);
  const delRec = new AlgoStruct.core.TraceRecorder(delTree.root, emptyMeta(), '', 0, { getLayoutKey: s => s });
  delTree.delete(PRESETS.merge.val, delRec);
  const viewOpts = { structView: false, showNulls: true };
  const resolvedDel = delRec.snapshots.map(s => ({ ...s, resolved: TwoThreeLayout.resolve(s, viewOpts) }));
  let staticSearchPairs = 0;
  for (let i = 1; i < resolvedDel.length; i++) {
    const a = resolvedDel[i - 1];
    const b = resolvedDel[i];
    if (a.state === b.state) {
      staticSearchPairs++;
      const s0 = TwoThreeSceneCompiler.compile({ snapA: a, snapB: b, t: 0, theme, viewOpts });
      const s5 = TwoThreeSceneCompiler.compile({ snapA: a, snapB: b, t: 0.5, theme, viewOpts });
      const s1 = TwoThreeSceneCompiler.compile({ snapA: a, snapB: b, t: 1, theme, viewOpts });
      const mapCoords = sc => new Map(sc.records.filter(r => r.id.startsWith('node:')).map(r => [r.id, `${r.x.toFixed(3)},${r.y.toFixed(3)}`]));
      assert.deepEqual(mapCoords(s0), mapCoords(s5));
      assert.deepEqual(mapCoords(s0), mapCoords(s1));
    }
  }
  assert.ok(staticSearchPairs > 0, 'Delete search phase must reuse identical state snapshots');

  // 3. New root creation during isNewRoot split hides destination node until t >= 0.9
  const casTree = new TwoThreeTree(null);
  for (const v of PRESETS.cascade.setup) casTree.insert(v, null);
  const casRec = new AlgoStruct.core.TraceRecorder(casTree.root, emptyMeta(), '', 0, { getLayoutKey: s => s });
  casTree.insert(PRESETS.cascade.val, casRec);
  const resolvedCas = casRec.snapshots.map(s => ({ ...s, resolved: TwoThreeLayout.resolve(s, viewOpts) }));
  const newRootIdx = resolvedCas.findIndex(s => s.meta.splitInfo && s.meta.splitInfo.isNewRoot);
  assert.ok(newRootIdx > 0);
  const splitA = resolvedCas[newRootIdx - 1];
  const splitB = resolvedCas[newRootIdx];
  const newRootId = `node:${splitB.meta.splitInfo.promotedToId}`;
  const midSplit = TwoThreeSceneCompiler.compile({ snapA: splitA, snapB: splitB, t: 0.5, theme, viewOpts });
  assert.ok(!midSplit.records.some(r => r.id === newRootId), 'Destination new root must stay hidden while flying');
  assert.ok(midSplit.records.some(r => r.id === `fly:${splitB.meta.splitInfo.promotedVal}`), 'Promoted key must fly alone');
  const endSplit = TwoThreeSceneCompiler.compile({ snapA: splitA, snapB: splitB, t: 0.95, theme, viewOpts });
  assert.ok(endSplit.records.some(r => r.id === newRootId), 'Destination new root appears on landing');

  // 4. Ghost probe diving into leaf hides target key text until landing (zero duplicate)
  const ghostIdx = resolvedCas.findIndex(
    (s, i) => i > 0 && resolvedCas[i - 1].meta.floating && !resolvedCas[i - 1].meta.floating.pillOnly && resolvedCas[i - 1].state !== s.state
  );
  assert.ok(ghostIdx > 0, 'Insert preset must include a diving ghost transition');
  const gA = resolvedCas[ghostIdx - 1];
  const gB = resolvedCas[ghostIdx];
  const insertedVal = String(gA.meta.floating.val);
  const diving = TwoThreeSceneCompiler.compile({ snapA: gA, snapB: gB, t: 0.5, theme, viewOpts });
  const visibleLeafCopy = diving.records.some(r => {
    if (!r.id.startsWith('node:')) return false;
    if (String(r.value) === insertedVal) return true;
    return Array.isArray(r.cells) && r.cells.some(c => c.text === insertedVal);
  });
  assert.equal(visibleLeafCopy, false, 'Inserted value must stay hidden inside leaf while ghost probe dives');

  // 5. Implementation (structView): purple element refs, downward arrows to green value boxes below node, non-crossing child arrows, purple null dots on 2-nodes
  const structOpts = { structView: true, showNulls: true };
  const sSnap = {
    state: minMaxTree.root,
    meta: emptyMeta(),
    resolved: TwoThreeLayout.resolve({ state: minMaxTree.root }, structOpts)
  };
  const structScene = TwoThreeSceneCompiler.compile({ snapA: sSnap, snapB: null, t: 0, theme, viewOpts: structOpts });
  const elemArrows = structScene.connectors.filter(c => c.id && c.id.startsWith('struct:elem:'));
  assert.ok(elemArrows.length >= 6, 'Every stored key must have a downward struct:elem pointer arrow');
  assert.ok(elemArrows.every(c => c.y2 > c.y1), 'Element pointer arrows must point downward to external value boxes below the node');
  assert.ok(
    structScene.records.some(r => Array.isArray(r.cells) && r.cells.some(c => c.fill === theme.STRUCT_ELEM_PTR_BG)),
    'Struct nodes must use purple element pointer cells'
  );
  const valBoxes = structScene.records.filter(r => /^node:\d+:k:\d+$/.test(r.id));
  assert.ok(valBoxes.length >= 6, 'External green value boxes must be rendered as separate records');
  assert.ok(valBoxes.every(r => r.interactive && r.cells[0].fill === theme.NODE_VAL_BG && r.cells[0].textColor === theme.VAL_TEXT));
  const structNodeById = new Map(structScene.records.filter(r => /^node:\d+$/.test(r.id)).map(r => [r.id, r]));
  for (const vb of valBoxes) {
    const parentRec = structNodeById.get(`node:${vb.entityId}`);
    assert.ok(parentRec && vb.y > parentRec.y + parentRec.h, 'External value boxes must sit cleanly below their Node23<T>');
  }
  const childEdges = structScene.connectors.filter(c => c.id && c.id.startsWith('edge:'));
  assert.ok(childEdges.length > 0);
  const ccw = (ax, ay, bx, by, cx, cy) => (cy - ay) * (bx - ax) > (by - ay) * (cx - ax);
  const segsCross = (a, b, c, d) =>
    ccw(a.x, a.y, c.x, c.y, d.x, d.y) !== ccw(b.x, b.y, c.x, c.y, d.x, d.y) &&
    ccw(a.x, a.y, b.x, b.y, c.x, c.y) !== ccw(a.x, a.y, b.x, b.y, d.x, d.y);
  const edgeSegments = childEdges.map(edge => {
    const pts = edge.points || [{ x: edge.x1, y: edge.y1 }, { x: edge.x2, y: edge.y2 }];
    const segs = [];
    for (let i = 1; i < pts.length; i++) segs.push([pts[i - 1], pts[i]]);
    return { id: edge.id, segs };
  });
  for (let i = 0; i < edgeSegments.length; i++) {
    for (let j = i + 1; j < edgeSegments.length; j++) {
      for (const [a, b] of edgeSegments[i].segs) {
        for (const [c, d] of edgeSegments[j].segs) {
          assert.equal(segsCross(a, b, c, d), false, `Child arrows ${edgeSegments[i].id} and ${edgeSegments[j].id} must not cross`);
        }
      }
    }
  }
  assert.ok(
    structScene.dots.some(d => d.color === theme.HANDLE_ARROW),
    'Unused 2-node second value reference must render a purple null pointer dot'
  );

  // 6. Clicking a logical 3-node resolves exact per-key interactive hit zones
  const lSnap = {
    state: minMaxTree.root,
    meta: emptyMeta(),
    resolved: TwoThreeLayout.resolve({ state: minMaxTree.root }, viewOpts)
  };
  const logicalScene = TwoThreeSceneCompiler.compile({ snapA: lSnap, snapB: null, t: 0, theme, viewOpts });
  const capsule = logicalScene.records.find(r => r.id === `node:${leftLeaf.id}`);
  assert.ok(capsule && capsule.interactive === false, 'Spanning 3-node capsule must not intercept key hit zones');
  const k0 = logicalScene.records.find(r => r.id === `node:${leftLeaf.id}:k:0`);
  const k1 = logicalScene.records.find(r => r.id === `node:${leftLeaf.id}:k:1`);
  assert.ok(k0 && k0.interactive === true && k0.payload.value === 10);
  assert.ok(k1 && k1.interactive === true && k1.payload.value === 15);
  assert.ok(k0.x < k1.x, 'Left hit zone must sit left of right hit zone');

  // 7. TraceRecorder seeded with tree._snap() keeps snapshot[0] uncorrupted and identical to delete search phase
  const delSnapTree = new TwoThreeTree(null);
  for (const v of PRESETS.merge.setup) delSnapTree.insert(v, null);
  const preDeleteJson = JSON.stringify(delSnapTree.root);
  const snapDelRec = new AlgoStruct.core.TraceRecorder(delSnapTree._snap(), emptyMeta(), '', 0, { getLayoutKey: s => s });
  delSnapTree.delete(PRESETS.merge.val, snapDelRec);
  assert.equal(JSON.stringify(snapDelRec.snapshots[0].state), preDeleteJson, 'snapshot[0] must remain the exact pre-delete tree');
  assert.equal(snapDelRec.snapshots[0].state, snapDelRec.snapshots[1].state, 'snapshot[0] must share reference with first delete search step');

  // 8. Inserting an existing key overwrites instead of skipping
  const owTree = new TwoThreeTree(null);
  for (const v of [40, 20, 60]) owTree.insert(v, null);
  const owRec = new AlgoStruct.core.TraceRecorder(owTree._snap(), emptyMeta(), '', 0, { getLayoutKey: s => s });
  assert.equal(owTree.insert(40, owRec), false);
  const owSnap = owRec.snapshots.find(s => s.meta.floating && s.meta.floating.decision === 'Overwrite');
  assert.ok(owSnap, 'Duplicate insert must show Overwrite decision');
  assert.ok(owSnap.text.toLowerCase().includes('overwrit'));
  assert.ok(!owSnap.text.toLowerCase().includes('skip'));
});


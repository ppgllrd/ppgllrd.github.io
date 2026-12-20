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
    'apps/skewheap/model.js',
    'apps/skewheap/layout.js',
    'apps/skewheap/adapter.js',
    'apps/skewheap/descriptor.js',
    'apps/skewheap/app.js'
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

test('SkewHeapModel enforces min-heap property without weight metadata across inserts, deletes, and merges', () => {
  const AlgoStruct = loadRuntime();
  const { SkewHeapModel, SkewNode, TreeUtils } = AlgoStruct.domains.skewheap;
  const silent = { emit() {} };

  // Deterministic PRNG
  let seed = 4242;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const model = new SkewHeapModel(null);
  const expected = [];
  for (let i = 0; i < 40; i++) {
    const val = Math.floor(rng() * 100);
    model.insert(val, silent);
    expected.push(val);
    assert.equal(TreeUtils.isValidMinHeap(model.root), true);
    assert.equal(TreeUtils.getSize(model.root), expected.length);
  }

  // SkewNode must store no weight/rank balance metadata
  assert.equal('weight' in model.root, false);
  assert.equal('rank' in model.root, false);

  expected.sort((a, b) => a - b);
  for (const expMin of expected) {
    assert.equal(model.minimum(silent), expMin);
    assert.equal(model.deleteMin(silent), expMin);
    assert.equal(TreeUtils.isValidMinHeap(model.root), true);
  }
  assert.equal(model.root, null);
  assert.equal(model.deleteMin(silent), null);

  // Explicit unconditional swap verification:
  // H1 = root(1) with left(20) [size 1] and right(null) [size 0]; merge with H2 = node(10).
  // Even though size(left)=1 == size(mergedRight)=1, Skew Heap unconditionally swaps Left <-> Right!
  const h1 = new SkewNode(1, new SkewNode(20), null);
  const h2 = new SkewNode(10);
  const merged = model.mergeWithSteps(h1, h2, silent);
  assert.equal(merged.val, 1);
  assert.equal(merged.left.val, 10, 'Unconditional swap must move merged right child (10) to left');
  assert.equal(merged.right.val, 20, 'Unconditional swap must move old left child (20) to right');
});

test('SkewSceneCompiler emits swap arrows, right-side guides, borderless circles, [elem|L|R] structs, and clean SVG', () => {
  const AlgoStruct = loadRuntime();
  const domain = AlgoStruct.domains.skewheap;
  const app = AlgoStruct.getApp('skewheap');
  assert.ok(app);
  assert.equal(app.initialViewOpts.showNulls, true, 'Nulls must be ON by default');

  const init = app.buildInitial();
  const stats = app.getStats(init.state);
  assert.ok(stats.metaText.includes('Nodes: 6'));
  assert.ok(stats.metaText.includes('Min: 3'));

  // Empty logical canvas is blank; empty struct view shows only ptr:root
  const emptyLogicalRaw = { state: domain.makeSkewState([], [], null), meta: domain.emptySkewMeta() };
  const emptyLogical = domain.SkewSceneCompiler.compile({
    snapA: { ...emptyLogicalRaw, resolved: domain.SkewLayout.resolve(emptyLogicalRaw, { structView: false, showNulls: true }) },
    snapB: null,
    t: 0,
    theme: AlgoStruct.core.CORE_THEMES.light,
    viewOpts: { structView: false, showNulls: true }
  });
  assert.equal(emptyLogical.records.length, 0);

  const emptyStruct = domain.SkewSceneCompiler.compile({
    snapA: { ...emptyLogicalRaw, resolved: domain.SkewLayout.resolve(emptyLogicalRaw, { structView: true, showNulls: true }) },
    snapB: null,
    t: 0,
    theme: AlgoStruct.core.CORE_THEMES.light,
    viewOpts: { structView: true, showNulls: true }
  });
  assert.equal(emptyStruct.pointers.length, 1);

  // Record an insert merge trace and verify swap arrow emission
  const model = new domain.SkewHeapModel(domain.extractHeapRoot(init.state));
  const rec = new AlgoStruct.core.TraceRecorder(init.state, domain.emptySkewMeta());
  model.insert(5, rec);
  assert.ok(rec.snapshots.some(s => s.meta.swapNodeIds && s.meta.swapNodeIds.size > 0), 'Merge must emit swapNodeIds');

  for (const themeName of ['light', 'dark']) {
    const theme = AlgoStruct.core.CORE_THEMES[themeName];
    for (const structView of [false, true]) {
      const viewOpts = { structView, showNulls: true };
      const resolvedSnaps = rec.snapshots.map(s => ({
        ...s,
        resolved: domain.SkewLayout.resolve(s, viewOpts)
      }));

      let sawSwapArrow = false;
      for (const snap of resolvedSnaps) {
        const sc = domain.SkewSceneCompiler.compile({
          snapA: snap,
          snapB: null,
          t: 0,
          theme,
          viewOpts,
          hoveredRecordId: null
        });
        if (sc.records.length > 0) {
          assert.ok(sc.guides.length > 0, 'Must emit right-side level guides');
        }
        if (sc.connectors.some(c => c.route === 'doubleQuadArc')) sawSwapArrow = true;
        if (!structView) {
          for (const r of sc.records) {
            if (r.shape === 'circle') {
              assert.equal(r.badges?.length || 0, 0, 'Skew heap circle nodes must not have weight badges');
            }
          }
        } else {
          for (const r of sc.records) {
            if (Array.isArray(r.cells) && r.id.startsWith('node:') && r.cells.length >= 3) {
              // [external val box, elem ptr, left ptr, right ptr] = 4 cells total (no meta/weight cell!)
              assert.ok(r.cells.length <= 4, 'Skew heap struct node must omit weight cell');
            }
          }
        }
      }
      assert.equal(sawSwapArrow, true, `Must render doubleQuadArc swap arrows (${themeName}, structView=${structView})`);

      // SVG export check
      const engine = new AlgoStruct.core.SceneEngine(makeMockCanvas(), {
        theme,
        layoutEngine: app.layoutEngine,
        sceneCompiler: app.sceneCompiler,
        viewOpts
      });
      engine.snapshots = engine.resolveAllSnapshots(init.snapshots);
      engine.currentSnapshotIndex = 0;
      const svg = engine.exportSvg();
      assert.ok(svg.includes('<svg') && svg.includes('</svg>'));
      assert.ok(svg.includes('>3<') && svg.includes('>12<') && svg.includes('>30<'));
      assert.ok(!svg.includes('NaN'), `SVG contains NaN (${themeName}, structView=${structView})`);
      engine.destroy();
    }
  }

  let copied = null;
  let statusMsg = '';
  app.onRecordClick(
    { val: 12, depth: 1, isEmptySlot: false },
    { setStatus: m => { statusMsg = m; } },
    { setInputValue: v => { copied = v; } }
  );
  assert.equal(copied, '12');
  assert.ok(statusMsg.includes('12'));
});

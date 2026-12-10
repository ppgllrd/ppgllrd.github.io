import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const UF_FILES = [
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
  'apps/unionfind/model.js',
  'apps/unionfind/layout.js',
  'apps/unionfind/adapter.js',
  'apps/unionfind/descriptor.js',
  'apps/unionfind/app.js'
];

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
  const rect = () => ({ width: 960, height: 640, left: 0, top: 0 });
  return {
    width: 960,
    height: 640,
    style: {},
    parentElement: { clientWidth: 960, clientHeight: 640, getBoundingClientRect: rect },
    getBoundingClientRect: rect,
    getContext: () => ctx,
    addEventListener: noop,
    removeEventListener: noop
  };
}

test('Union-Find model initializes sample forest, supports find with/without compression, union heuristics, and connected queries', () => {
  const runtime = loadAlgoStruct(UF_FILES);
  const uf = runtime.domains.unionfind;

  const init = uf.createEmptyState('sample', 8, 'size', true);
  assert.deepEqual(init.parent, [0, 0, 0, 2, 4, 5, 5, 7]);
  assert.equal(uf.countComponents(init), 4);
  assert.equal(uf.isAllSingletons(init), false);

  // find(3) with path compression redirects 3 directly to root 0 and resets flashes at end
  const mComp = uf.createModel(init);
  const findSnaps = mComp.runFind(3);
  assert.ok(findSnaps.length >= 6);
  const lastFindSnap = findSnaps[findSnaps.length - 1];
  const prevFindSnap = findSnaps[findSnaps.length - 2];
  assert.ok(prevFindSnap.pause > 0);
  assert.ok((prevFindSnap.meta.flashNodes || []).length > 0);
  assert.deepEqual(lastFindSnap.meta, {});
  const afterComp = mComp.getState();
  assert.equal(afterComp.lastOp.root, 0);
  assert.equal(afterComp.parent[3], 0);

  // find(3) without path compression preserves parent[3] = 2
  const noCompInit = uf.createEmptyState('sample', 8, 'size', false);
  const mNoComp = uf.createModel(noCompInit);
  mNoComp.runFind(3);
  assert.equal(mNoComp.getState().parent[3], 2);

  // union by size: {5, 6} (size 2) attaches under {0, 1, 2, 3} (size 4) and resets highlights at end
  const mUnion = uf.createModel(init);
  const unionSnaps = mUnion.runUnion(3, 6);
  assert.deepEqual(unionSnaps[unionSnaps.length - 1].meta, {});
  const afterUnion = mUnion.getState();
  assert.equal(afterUnion.parent[5], 0);
  assert.equal(afterUnion.size[0], 6);
  assert.equal(uf.countComponents(afterUnion), 3);

  // connected checks reset highlights at end
  const mConn = uf.createModel(afterUnion);
  const connTrueSnaps = mConn.runConnected(3, 6);
  assert.equal(mConn.getState().lastOp.connected, true);
  assert.deepEqual(connTrueSnaps[connTrueSnaps.length - 1].meta, {});
  const connFalseSnaps = mConn.runConnected(3, 4);
  assert.equal(mConn.getState().lastOp.connected, false);
  assert.deepEqual(connFalseSnaps[connFalseSnaps.length - 1].meta, {});

  // union by rank tie bumps winner rank
  const sRank = uf.createEmptyState('singletons', 4, 'rank', false);
  const mRank = uf.createModel(sRank);
  mRank.runUnion(0, 1);
  assert.equal(mRank.getState().parent[1], 0);
  assert.equal(mRank.getState().rank[0], 1);
  mRank.runUnion(2, 3);
  assert.equal(mRank.getState().parent[3], 2);
  assert.equal(mRank.getState().rank[2], 1);
  mRank.runUnion(0, 2);
  assert.equal(mRank.getState().parent[2], 0);
  assert.equal(mRank.getState().rank[0], 2);

  // reset returns to all singletons
  mRank.resetToSingletons();
  assert.equal(uf.isAllSingletons(mRank.getState()), true);
  assert.deepEqual(mRank.getState().parent, [0, 1, 2, 3]);
});

test('Union-Find layout and scene compiler emit equivalence class graphs, root self-loops, and parent[] array', () => {
  const runtime = loadAlgoStruct(UF_FILES);
  const plugin = runtime.getApp('unionfind');
  const seed = plugin.buildInitial();
  const snap = seed.snapshots[0];
  const resolved = plugin.layoutEngine.resolve(snap, plugin.initialViewOpts);

  assert.equal(resolved.nodes.length, 8);
  assert.ok(resolved.bounds.hasNodes);
  assert.ok(resolved.arrayY > resolved.nodes[3].y);

  for (const mode of ['light', 'dark']) {
    const theme = runtime.core.CORE_THEMES[mode];
    const scene = plugin.sceneCompiler.compile({
      snapA: { ...snap, resolved },
      snapB: null,
      t: 1,
      theme,
      viewOpts: { showMeta: true }
    });

    const circleNodes = scene.records.filter(r => r.shape === 'circle');
    const arrayCells = scene.records.filter(r => r.id.startsWith('uf-arr:'));
    assert.equal(circleNodes.length, 8);
    assert.equal(arrayCells.length, 8);

    // 4 roots (0, 4, 5, 7) must have selfLoop connectors; 4 non-roots (1, 2, 3, 6) must have directed line connectors
    const selfLoops = scene.backConnectors.filter(c => c.route === 'selfLoop');
    const parentEdges = scene.backConnectors.filter(c => c.route === 'line');
    assert.equal(selfLoops.length, 4);
    assert.equal(parentEdges.length, 4);

    for (const c of selfLoops) {
      assert.ok(Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.r));
    }
    for (const e of parentEdges) {
      assert.equal(e.showHead, true);
      assert.ok(Number.isFinite(e.x1) && Number.isFinite(e.y1) && Number.isFinite(e.x2) && Number.isFinite(e.y2));
    }
  }
});

test('SceneEngine.exportSvg renders Union-Find self-loops and parent array cleanly without NaN or [object Object]', () => {
  const noop = () => {};
  globalThis.addEventListener = globalThis.addEventListener || noop;
  globalThis.removeEventListener = globalThis.removeEventListener || noop;
  globalThis.requestAnimationFrame = globalThis.requestAnimationFrame || (() => 1);
  globalThis.cancelAnimationFrame = globalThis.cancelAnimationFrame || noop;
  globalThis.devicePixelRatio = 1;

  const runtime = loadAlgoStruct(UF_FILES);
  const plugin = runtime.getApp('unionfind');
  const seed = plugin.buildInitial();

  const engine = new runtime.core.SceneEngine(makeMockCanvas(), {
    theme: runtime.core.CORE_THEMES.light,
    layoutEngine: plugin.layoutEngine,
    sceneCompiler: plugin.sceneCompiler,
    viewOpts: plugin.initialViewOpts
  });
  engine.snapshots = engine.resolveAllSnapshots(seed.snapshots, engine.viewOpts);
  engine.currentSnapshotIndex = 0;

  const svgLight = engine.exportSvg();
  assert.ok(svgLight.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(svgLight.includes('<svg '));
  assert.ok(svgLight.includes('parent'));
  assert.ok(svgLight.includes('s:4'), 'Root size label must render as text, not [object Object]');
  assert.ok(!svgLight.includes('[object Object]'), 'SVG must not contain [object Object]');
  assert.ok(svgLight.includes('<path d='));
  assert.ok(!svgLight.includes('NaN'), 'Light SVG must not contain NaN');

  engine.setTheme(runtime.core.CORE_THEMES.dark);
  const svgDark = engine.exportSvg({ mode: 'viewport', includeBackground: true });
  assert.ok(svgDark.includes('<svg '));
  assert.ok(!svgDark.includes('[object Object]'));
  assert.ok(!svgDark.includes('NaN'), 'Dark SVG must not contain NaN');
  engine.destroy();
});

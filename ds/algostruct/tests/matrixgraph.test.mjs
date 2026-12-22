import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const MG_FILES = [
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
  'shared/js/families/graphLayout.js',
  'apps/matrixgraph/model.js',
  'apps/matrixgraph/layout.js',
  'apps/matrixgraph/adapter.js',
  'apps/matrixgraph/descriptor.js',
  'apps/matrixgraph/app.js'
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

test('MatrixGraph stores no vertex/edge count fields, manages freeIndices min-PQ, recycles slots on deleteVertex, and expands capacity 2x', () => {
  const runtime = loadAlgoStruct(MG_FILES);
  const mg = runtime.domains.matrixgraph;

  const model = mg.createModel(mg.createEmptyState('sample'));
  let st = model.getState();

  // Verify no stored numVertices or numEdges fields exist
  assert.equal('numVertices' in st, false);
  assert.equal('numEdges' in st, false);
  assert.equal(st.capacity, 8);
  assert.deepEqual(st.vertexToIndex, { A: 0, B: 1, C: 2, D: 3, E: 4 });
  assert.deepEqual(st.indexToVertex, ['A', 'B', 'C', 'D', 'E', null, null, null]);
  assert.deepEqual(st.freeIndices, [5, 6, 7]);

  // Deleting vertex B (index 1) clears row/col 1, sets indexToVertex[1] = null, and pushes 1 to front of freeIndices min-PQ
  const delSnaps = model.deleteVertex('B');
  st = model.getState();
  assert.equal(st.vertexToIndex.B, undefined);
  assert.equal(st.indexToVertex[1], null);
  assert.deepEqual(st.freeIndices, [1, 5, 6, 7]);
  for (let i = 0; i < st.capacity; i++) {
    assert.equal(st.matrix[1][i], false);
    assert.equal(st.matrix[i][1], false);
  }
  assert.ok(delSnaps.some(s => (s.meta?.crossSlots || []).includes(1)));
  assert.ok(delSnaps.some(s => (s.meta?.crossNodes || []).includes('B')));

  // Adding vertex F polls lowest free index (1) from freeIndices
  model.addVertex('f');
  st = model.getState();
  assert.equal(st.vertexToIndex.F, 1);
  assert.equal(st.indexToVertex[1], 'F');
  assert.deepEqual(st.freeIndices, [5, 6, 7]);

  // Self-loops and missing endpoints are rejected
  model.addEdge('A', 'A');
  assert.equal(model.getState().matrix[0][0], false);
  model.addEdge('A', 'Z');
  assert.match(model.getState().lastResult.text, /missing Z/);

  // Symmetric addEdge and deleteEdge
  const addESnaps = model.addEdge('e', 'f');
  st = model.getState();
  assert.equal(st.matrix[4][1], true);
  assert.equal(st.matrix[1][4], true);
  assert.ok(addESnaps.some(s => (s.meta?.hiddenEdges || []).includes('E-F')));

  model.deleteEdge('E', 'F');
  st = model.getState();
  assert.equal(st.matrix[4][1], false);
  assert.equal(st.matrix[1][4], false);

  // Full capacity preset (8/8) triggers expandCapacity() 8 -> 16 on next addVertex
  model.selectPreset('full');
  assert.deepEqual(model.getState().freeIndices, []);
  const expSnaps = model.addVertex('I');
  st = model.getState();
  assert.equal(st.capacity, 16);
  assert.equal(st.matrix.length, 16);
  assert.equal(st.indexToVertex.length, 16);
  assert.equal(st.vertexToIndex.I, 8);
  assert.equal(st.indexToVertex[8], 'I');
  assert.deepEqual(st.freeIndices, [9, 10, 11, 12, 13, 14, 15]);
  assert.ok(expSnaps.some(s => s.text.includes('expandCapacity()')));
});

test('MatrixGraph queries compute successors, degree, vertices, edges (upper triangle), numVertices, and numEdges dynamically', () => {
  const runtime = loadAlgoStruct(MG_FILES);
  const mg = runtime.domains.matrixgraph;
  const model = mg.createModel(mg.createEmptyState('sample'));

  // Delete A (index 0) to leave a null hole at index 0 before scanning
  model.deleteVertex('A');

  model.querySuccessors('B');
  assert.equal(model.getState().lastResult.text, 'successors(B) = {C, D}');

  model.queryDegree('B');
  assert.match(model.getState().lastResult.text, /^degree\(B\) = 2\b/);

  model.queryVertices();
  assert.equal(model.getState().lastResult.text, 'vertices() = {B, C, D, E}');

  const edgeSnaps = model.queryEdges();
  assert.equal(model.getState().lastResult.text, 'edges() = {B - C, B - D}');
  assert.ok(edgeSnaps.some(s => s.text.includes('indexToVertex[0] == null → skip free slot 0')));

  const nvSnaps = model.queryNumVertices();
  assert.equal(model.getState().lastResult.text, 'numVertices() = 4');
  assert.ok(nvSnaps.some(s => s.meta?.querySet?.countValue === 4));

  const neSnaps = model.queryNumEdges();
  assert.equal(model.getState().lastResult.text, 'numEdges() = 2');
  assert.ok(neSnaps.some(s => s.meta?.querySet?.countValue === 2));

  // Clear resets to initial 8x8 capacity
  model.clearGraph();
  const cleared = model.getState();
  assert.equal(cleared.capacity, 8);
  assert.deepEqual(cleared.freeIndices, [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(mg.getActiveVertices(cleared), []);
});

test('MatrixGraph compiles cleanly in light/dark themes, exposes English metadata, and exports SVG without NaN', () => {
  const noop = () => {};
  globalThis.addEventListener = globalThis.addEventListener || noop;
  globalThis.removeEventListener = globalThis.removeEventListener || noop;
  globalThis.requestAnimationFrame = globalThis.requestAnimationFrame || (() => 1);
  globalThis.cancelAnimationFrame = globalThis.cancelAnimationFrame || noop;
  globalThis.devicePixelRatio = 1;

  const runtime = loadAlgoStruct(MG_FILES);
  const mg = runtime.domains.matrixgraph;
  const plugin = runtime.getApp('matrixgraph');

  assert.equal(plugin.descriptor.drawerTitle, 'Inspector');
  assert.equal(plugin.descriptor.shortLabel, 'Undirected Graph (Matrix)');

  const stats = plugin.getStats(mg.createEmptyState('sample'));
  assert.equal(stats.rows.some(r => r.label.includes('numVertices') && !r.label.includes('computed')), false);
  assert.ok(stats.rows.some(r => r.label === 'freeIndices (PQ)' && r.value.includes('[5, 6, 7]')));
  assert.ok(stats.rows.some(r => r.label === 'indexToVertex[]'));

  const model = mg.createModel(mg.createEmptyState('sample'));
  const snaps = model.addVertex('F');

  const engine = new runtime.core.SceneEngine(makeMockCanvas(), {
    theme: runtime.core.CORE_THEMES.light,
    layoutEngine: plugin.layoutEngine,
    sceneCompiler: plugin.sceneCompiler,
    viewOpts: plugin.initialViewOpts || {}
  });
  engine.snapshots = engine.resolveAllSnapshots(snaps, engine.viewOpts);
  engine.currentSnapshotIndex = engine.snapshots.length - 1;

  for (const mode of ['light', 'dark']) {
    engine.setTheme(runtime.core.CORE_THEMES[mode]);
    const svg = engine.exportSvg();
    assert.ok(svg.includes('<svg ') && svg.includes('</svg>'));
    assert.ok(svg.includes('indexToVertex'));
    assert.ok(svg.includes('vertexToIndex'));
    assert.ok(svg.includes('freeIndices'));
    assert.ok(svg.includes('matrix[ ][ ]'));
    assert.equal(svg.includes('NaN'), false, `SVG (${mode}) must not contain NaN`);
  }

  // Verify expanded 16x16 capacity renders cleanly without NaN
  model.selectPreset('full');
  const expSnaps = model.addVertex('I');
  engine.snapshots = engine.resolveAllSnapshots(expSnaps, engine.viewOpts);
  engine.currentSnapshotIndex = engine.snapshots.length - 1;
  const svg16 = engine.exportSvg();
  assert.ok(svg16.includes('boolean[16][16]'));
  assert.equal(svg16.includes('NaN'), false);
  engine.destroy();

  // Verify A - B blue hyphen rendering and accurate legend borders/colors in both themes
  const edgeModel = mg.createModel(mg.createEmptyState('sample'));
  const eSnaps = edgeModel.queryEdges();
  const candSnap = eSnaps.find(s => s.meta?.querySet?.candidate === 'A - B' && (s.meta?.querySet?.items || []).length > 0);
  assert.ok(candSnap);
  const finalEdgeSnap = eSnaps[eSnaps.length - 1];

  for (const mode of ['light', 'dark']) {
    const theme = runtime.core.CORE_THEMES[mode];
    const candScene = plugin.sceneCompiler.compile({
      snapA: { ...candSnap, resolved: plugin.layoutEngine.resolve(candSnap) },
      snapB: null,
      t: 1,
      theme
    });
    assert.equal(candScene.overlays.find(o => o.id === 'mg-qset:cand:p1')?.text, ' - ');
    assert.equal(candScene.overlays.find(o => o.id === 'mg-qset:cand:p1')?.color, theme.PTR_BLUE);
    assert.equal(candScene.overlays.find(o => o.id === 'mg-qset:cand:p0')?.color, theme.VAL_TEXT);
    assert.equal(candScene.overlays.find(o => o.id === 'mg-qset:cand:p2')?.color, theme.VAL_TEXT);
    assert.equal(candScene.overlays.find(o => o.id === 'mg-qset:item:0:p1')?.text, ' - ');
    assert.equal(candScene.overlays.find(o => o.id === 'mg-qset:item:0:p1')?.color, theme.PTR_BLUE);

    const finalScene = plugin.sceneCompiler.compile({
      snapA: { ...finalEdgeSnap, resolved: plugin.layoutEngine.resolve(finalEdgeSnap) },
      snapB: null,
      t: 1,
      theme
    });
    const resultHyphens = finalScene.overlays.filter(
      o => o.id?.startsWith('mg-label:result-seg:') && o.text === ' - '
    );
    assert.equal(resultHyphens.length, 4);
    for (const h of resultHyphens) {
      assert.equal(h.color, theme.PTR_BLUE);
    }
  }

  const legendItems = plugin.descriptor.getLegendItems({}, runtime.core.CORE_THEMES.light);
  const byId = Object.fromEntries(legendItems.map(item => [item.id, item]));
  assert.equal(byId.vertex.borderColorKey, undefined);
  assert.equal(byId['free-slot'].borderColorKey, undefined);
  assert.equal(byId['matrix-true'].borderColorKey, 'NODE_PTR_BORDER');
  assert.equal(byId['pq-min'].borderColorKey, 'PTR_BLUE');
  assert.equal(byId.active.borderColorKey, 'PATH_EDGE');
  assert.equal(byId.found.borderColorKey, 'GREEN');
  assert.equal(byId.delete.borderColorKey, 'RED');
  assert.equal(byId.edge.colorKey, 'PTR_BLUE');
  assert.ok(byId.edge.label.includes('u - v'));
  assert.equal(byId['new-edge'].colorKey, 'GREEN');
});

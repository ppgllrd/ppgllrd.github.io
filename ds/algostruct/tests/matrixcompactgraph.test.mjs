import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const MCG_FILES = [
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
  'apps/matrixcompactgraph/model.js',
  'apps/matrixcompactgraph/layout.js',
  'apps/matrixcompactgraph/adapter.js',
  'apps/matrixcompactgraph/descriptor.js',
  'apps/matrixcompactgraph/app.js'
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

test('MatrixCompactGraph maintains consecutive [0..numVertices-1] invariant, swaps last on deleteVertex, stores no edge count, and doubles capacity', () => {
  const runtime = loadAlgoStruct(MCG_FILES);
  const mcg = runtime.domains.matrixcompactgraph;

  // Exam preset: A@0, B@1, C@2, D@3 with edges A-B, B-C, C-D, A-D
  const model = mcg.createModel(mcg.createEmptyState('exam'));
  let st = model.getState();

  assert.equal(st.numVertices, 4);
  assert.equal('numberOfEdges' in st, false);
  assert.equal('numEdges' in st, false);
  assert.deepEqual(st.indexToVertex, ['A', 'B', 'C', 'D', null, null, null, null]);

  // Delete B (index 1 != last 3): moves D from 3 -> 1 step-by-step and preserves D's edges A-D and C-D
  const delSnaps = model.deleteVertex('B');
  st = model.getState();
  assert.equal(st.numVertices, 3);
  assert.equal(st.vertexToIndex.B, undefined);
  assert.equal(st.vertexToIndex.D, 1);
  assert.deepEqual(st.indexToVertex, ['A', 'D', 'C', null, null, null, null, null]);

  // Remaining edges: A-D (0,1) and D-C (1,2)
  assert.equal(st.matrix[0][1], true);
  assert.equal(st.matrix[1][0], true);
  assert.equal(st.matrix[1][2], true);
  assert.equal(st.matrix[2][1], true);
  assert.equal(st.matrix[0][2], false);
  // Diagonal and unused row/col 3 must be false
  for (let i = 0; i < 8; i++) {
    assert.equal(st.matrix[i][i], false);
    assert.equal(st.matrix[3][i], false);
    assert.equal(st.matrix[i][3], false);
  }
  assert.ok(delSnaps.some(s => s.meta?.indexMarkers?.[1] === 'index' && s.meta?.indexMarkers?.[3] === 'last'));
  assert.ok(delSnaps.some(s => (s.meta?.flashCells || []).includes('1:0')));

  // Delete last vertex C (index 2 == last 2): no swap, numVertices drops to 2
  model.deleteVertex('C');
  st = model.getState();
  assert.equal(st.numVertices, 2);
  assert.deepEqual(st.indexToVertex, ['A', 'D', null, null, null, null, null, null]);
  assert.equal(st.matrix[1][2], false);
  assert.equal(st.matrix[2][1], false);

  // Add vertex E -> takes index numVertices = 2
  model.addVertex('e');
  st = model.getState();
  assert.equal(st.numVertices, 3);
  assert.equal(st.vertexToIndex.E, 2);
  assert.equal(st.indexToVertex[2], 'E');

  // Self-loops rejected; addEdge & deleteEdge step through both matrix[i][j] and matrix[j][i]
  model.addEdge('A', 'A');
  assert.equal(model.getState().matrix[0][0], false);

  const addESnaps = model.addEdge('D', 'E');
  st = model.getState();
  assert.equal(st.matrix[1][2], true);
  assert.equal(st.matrix[2][1], true);
  assert.ok(addESnaps.some(s => (s.meta?.flashCells || []).includes('1:2')));
  assert.ok(addESnaps.some(s => (s.meta?.flashCells || []).includes('2:1')));

  const delESnaps = model.deleteEdge('D', 'E');
  st = model.getState();
  assert.equal(st.matrix[1][2], false);
  assert.equal(st.matrix[2][1], false);
  assert.ok(delESnaps.some(s => (s.meta?.crossCells || []).includes('1:2')));
  assert.ok(delESnaps.some(s => (s.meta?.crossCells || []).includes('2:1')));

  // Full capacity triggers doubleCapacity() 8 -> 16
  model.selectPreset('full');
  assert.equal(model.getState().numVertices, 8);
  const expSnaps = model.addVertex('I');
  st = model.getState();
  assert.equal(st.capacity, 16);
  assert.equal(st.numVertices, 9);
  assert.equal(st.indexToVertex[8], 'I');
  assert.equal(st.indexToVertex[9], null);
  assert.ok(expSnaps.some(s => s.text.includes('doubleCapacity()')));
});

test('MatrixCompactGraph queries animate matrix scans and compute numberOfEdges from strict upper triangle', () => {
  const runtime = loadAlgoStruct(MCG_FILES);
  const mcg = runtime.domains.matrixcompactgraph;
  const model = mcg.createModel(mcg.createEmptyState('exam'));

  model.queryIsEmpty();
  assert.equal(model.getState().lastResult.text, 'isEmpty() = false');

  model.queryNumberOfVertices();
  assert.equal(model.getState().lastResult.text, 'numberOfVertices() = 4');

  const succSnaps = model.querySuccessors('B');
  assert.ok(succSnaps.some(s => s.meta?.subMatrix?.min === 0 && s.meta?.subMatrix?.max === 3));
  assert.equal(model.getState().lastResult.text, 'successors(B) = {A, C}');

  model.queryDegree('D');
  assert.match(model.getState().lastResult.text, /^degree\(D\) = 2\b/);

  const edgeSnaps = model.queryEdges();
  assert.ok(edgeSnaps.some(s => s.meta?.subMatrix?.min === 0 && s.meta?.subMatrix?.max === 3));
  assert.equal(model.getState().lastResult.text, 'edges() = {A - B, A - D, B - C, C - D}');

  const neSnaps = model.queryNumberOfEdges();
  assert.ok(neSnaps.some(s => s.meta?.subMatrix?.min === 0 && s.meta?.subMatrix?.max === 3));
  assert.equal(model.getState().lastResult.text, 'numberOfEdges() = 4');
});

test('MatrixCompactGraph scene renders numVertices boundary, dims unused cells, formats blue-hyphen edges, and exports SVG cleanly', () => {
  const noop = () => {};
  globalThis.addEventListener = globalThis.addEventListener || noop;
  globalThis.removeEventListener = globalThis.removeEventListener || noop;
  globalThis.requestAnimationFrame = globalThis.requestAnimationFrame || (() => 1);
  globalThis.cancelAnimationFrame = globalThis.cancelAnimationFrame || noop;
  globalThis.devicePixelRatio = 1;

  const runtime = loadAlgoStruct(MCG_FILES);
  const mcg = runtime.domains.matrixcompactgraph;
  const plugin = runtime.getApp('matrixcompactgraph');

  const model = mcg.createModel(mcg.createEmptyState('exam'));
  const eSnaps = model.queryEdges();
  const focusSnap = eSnaps.find(s => s.meta?.subMatrix?.max === 3);
  assert.ok(focusSnap);
  const resolved = plugin.layoutEngine.resolve(focusSnap);

  for (const mode of ['light', 'dark']) {
    const theme = runtime.core.CORE_THEMES[mode];
    const scene = plugin.sceneCompiler.compile({
      snapA: { ...focusSnap, resolved },
      snapB: null,
      t: 1,
      theme
    });

    assert.ok(scene.overlays.some(o => o.id === 'mcg-submatrix:frame' && o.stroke === theme.PATH_EDGE));
    assert.ok(scene.overlays.some(o => o.id === 'mcg-numvertices:text' && o.text === 'numVertices = 4'));
    assert.ok(scene.connectors.some(c => c.id === 'mcg-prefix-divider'));

    // Cell outside [0..3] × [0..3] is dimmed; inner cell is full alpha
    const outerCell = scene.records.find(r => r.id === 'mcg-cell:4:4');
    const innerCell = scene.records.find(r => r.id === 'mcg-cell:0:1');
    assert.equal(outerCell.alpha, 0.25);
    assert.equal(innerCell.alpha, 1);

    const finalSnap = eSnaps[eSnaps.length - 1];
    const finalScene = plugin.sceneCompiler.compile({
      snapA: { ...finalSnap, resolved: plugin.layoutEngine.resolve(finalSnap) },
      snapB: null,
      t: 1,
      theme
    });
    const hyphens = finalScene.overlays.filter(
      o => o.id?.startsWith('mcg-label:result-seg:') && o.text === ' - '
    );
    assert.equal(hyphens.length, 4);
    for (const h of hyphens) {
      assert.equal(h.color, theme.PTR_BLUE);
    }
  }

  // Legend border consistency
  const legendItems = plugin.descriptor.getLegendItems({}, runtime.core.CORE_THEMES.light);
  const byId = Object.fromEntries(legendItems.map(item => [item.id, item]));
  assert.equal(byId.vertex.borderColorKey, undefined);
  assert.equal(byId['free-slot'].borderColorKey, undefined);
  assert.equal(byId['matrix-true'].borderColorKey, 'NODE_PTR_BORDER');
  assert.equal(byId.active.borderColorKey, 'PATH_EDGE');
  assert.equal(byId.found.borderColorKey, 'GREEN');
  assert.equal(byId.delete.borderColorKey, 'RED');

  // SVG export in light & dark themes (8x8 and 16x16)
  const engine = new runtime.core.SceneEngine(makeMockCanvas(), {
    theme: runtime.core.CORE_THEMES.light,
    layoutEngine: plugin.layoutEngine,
    sceneCompiler: plugin.sceneCompiler,
    viewOpts: plugin.initialViewOpts || {}
  });
  engine.snapshots = engine.resolveAllSnapshots(eSnaps, engine.viewOpts);
  engine.currentSnapshotIndex = 1;

  for (const mode of ['light', 'dark']) {
    engine.setTheme(runtime.core.CORE_THEMES[mode]);
    const svg = engine.exportSvg();
    assert.ok(svg.includes('<svg ') && svg.includes('</svg>'));
    assert.ok(svg.includes('numVertices = 4'));
    assert.ok(svg.includes('indexToVertex'));
    assert.equal(svg.includes('NaN'), false, `SVG (${mode}) must not contain NaN`);
  }

  model.selectPreset('full');
  const expSnaps = model.addVertex('I');
  engine.snapshots = engine.resolveAllSnapshots(expSnaps, engine.viewOpts);
  engine.currentSnapshotIndex = engine.snapshots.length - 1;
  const svg16 = engine.exportSvg();
  assert.ok(svg16.includes('length = 16'));
  assert.ok(svg16.includes('boolean[16][16]'));
  assert.equal(svg16.includes('NaN'), false);
  engine.destroy();
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const MBG_FILES = [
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
  'apps/matrixbitsetgraph/model.js',
  'apps/matrixbitsetgraph/layout.js',
  'apps/matrixbitsetgraph/adapter.js',
  'apps/matrixbitsetgraph/descriptor.js',
  'apps/matrixbitsetgraph/app.js'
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

test('MatrixBitSetGraph stores no edge count, models occupiedIndices as boolean[], uses nextMissing(0), and expands 2x', () => {
  const runtime = loadAlgoStruct(MBG_FILES);
  const mbg = runtime.domains.matrixbitsetgraph;

  const model = mbg.createModel(mbg.createEmptyState('sample'));
  let st = model.getState();

  // No stored edge or vertex counts
  assert.equal('numberOfEdges' in st, false);
  assert.equal('numEdges' in st, false);
  assert.equal('numVertices' in st, false);

  assert.equal(st.capacity, 8);
  assert.deepEqual(st.occupiedIndices, [true, true, true, true, true, false, false, false]);
  assert.deepEqual(st.indexToVertex, ['A', 'B', 'C', 'D', 'E', null, null, null]);

  // Deleting vertex B (index 1) clears row/col 1, marks occupiedIndices[1] = false, and nulls indexToVertex[1]
  const delSnaps = model.deleteVertex('B');
  st = model.getState();
  assert.equal(st.vertexToIndex.B, undefined);
  assert.equal(st.indexToVertex[1], null);
  assert.deepEqual(st.occupiedIndices, [true, false, true, true, true, false, false, false]);
  assert.ok(delSnaps.some(s => (s.meta?.crossBits || []).includes(1)));
  assert.ok(delSnaps.some(s => s.meta?.bitBounds?.min === 0 && s.meta?.bitBounds?.max === 4));
  assert.ok(delSnaps.some(s => s.meta?.subMatrix?.min === 0 && s.meta?.subMatrix?.max === 4));

  // Adding vertex F scans nextMissing(0) -> reuses index 1
  const addSnaps = model.addVertex('f');
  st = model.getState();
  assert.equal(st.vertexToIndex.F, 1);
  assert.equal(st.indexToVertex[1], 'F');
  assert.equal(st.occupiedIndices[1], true);
  assert.ok(addSnaps.some(s => s.meta?.bitRoles?.[0] === 'ACTIVE' && s.meta?.bitRoles?.[1] === 'FOUND'));

  // Self-loops rejected; valid edges update symmetrically after highlighting sub-square
  model.addEdge('A', 'A');
  assert.equal(model.getState().matrix[0][0], false);
  const addESnaps = model.addEdge('E', 'F');
  st = model.getState();
  assert.equal(st.matrix[4][1], true);
  assert.equal(st.matrix[1][4], true);
  assert.ok(addESnaps.some(s => s.meta?.subMatrix?.min === 0 && s.meta?.subMatrix?.max === 4));

  model.deleteEdge('E', 'F');
  st = model.getState();
  assert.equal(st.matrix[4][1], false);
  assert.equal(st.matrix[1][4], false);

  // Full capacity (all T) expands 8 -> 16
  model.selectPreset('full');
  assert.deepEqual(model.getState().occupiedIndices, Array(8).fill(true));
  const expSnaps = model.addVertex('I');
  st = model.getState();
  assert.equal(st.capacity, 16);
  assert.equal(st.occupiedIndices.length, 16);
  assert.equal(st.occupiedIndices[8], true);
  assert.equal(st.occupiedIndices[9], false);
  assert.ok(expSnaps.some(s => s.text.includes('expandCapacity()')));
});

test('MatrixBitSetGraph highlights min/max bounds and [min..max] sub-square BEFORE matrix scans and computes numberOfEdges dynamically', () => {
  const runtime = loadAlgoStruct(MBG_FILES);
  const mbg = runtime.domains.matrixbitsetgraph;
  const model = mbg.createModel(mbg.createEmptyState('gapped'));

  // Gapped preset places A@1, B@2, C@4, D@5 -> min=1, max=5, holes at 0, 3, 6, 7
  const st = model.getState();
  assert.deepEqual(st.occupiedIndices, [false, true, true, false, true, true, false, false]);
  assert.deepEqual(mbg.getOccupiedBounds(st.occupiedIndices), { min: 1, max: 5 });

  // successors(A) highlights [1..5] before scanning row 1 and skips index 3
  const succSnaps = model.querySuccessors('A');
  const boundsIdx = succSnaps.findIndex(s => s.meta?.subMatrix?.min === 1 && s.meta?.subMatrix?.max === 5);
  const firstScanIdx = succSnaps.findIndex(s => Object.keys(s.meta?.cellRoles || {}).length > 0);
  assert.ok(boundsIdx >= 0 && boundsIdx < firstScanIdx, 'Sub-square [1..5] must be highlighted before matrix row scan');
  assert.ok(succSnaps.some(s => s.text.includes('occupiedIndices[3] == F')));
  assert.equal(model.getState().lastResult.text, 'successors(A) = {B, C}');

  // degree(B)
  const degSnaps = model.queryDegree('B');
  assert.ok(degSnaps.some(s => s.meta?.subMatrix?.min === 1 && s.meta?.subMatrix?.max === 5));
  assert.match(model.getState().lastResult.text, /^degree\(B\) = 2\b/);

  // edges() highlights [1..5] sub-square and outputs A - B notation
  const edgeSnaps = model.queryEdges();
  const edgeBoundsIdx = edgeSnaps.findIndex(s => s.meta?.subMatrix?.min === 1 && s.meta?.subMatrix?.max === 5);
  const firstEdgeCellIdx = edgeSnaps.findIndex(s => Object.keys(s.meta?.cellRoles || {}).length > 0);
  assert.ok(edgeBoundsIdx >= 0 && edgeBoundsIdx < firstEdgeCellIdx);
  assert.equal(model.getState().lastResult.text, 'edges() = {A - B, A - C, B - D, C - D}');

  // numberOfEdges() highlights [1..5] sub-square and computes 4 without stored counter
  const neSnaps = model.queryNumberOfEdges();
  assert.ok(neSnaps.some(s => s.meta?.subMatrix?.min === 1 && s.meta?.subMatrix?.max === 5));
  assert.equal(model.getState().lastResult.text, 'numberOfEdges() = 4');
});

test('MatrixBitSetGraph scene aligns BitSet cells under indexToVertex[], highlights sub-square frame, dims outer cells, and exports SVG cleanly', () => {
  const noop = () => {};
  globalThis.addEventListener = globalThis.addEventListener || noop;
  globalThis.removeEventListener = globalThis.removeEventListener || noop;
  globalThis.requestAnimationFrame = globalThis.requestAnimationFrame || (() => 1);
  globalThis.cancelAnimationFrame = globalThis.cancelAnimationFrame || noop;
  globalThis.devicePixelRatio = 1;

  const runtime = loadAlgoStruct(MBG_FILES);
  const mbg = runtime.domains.matrixbitsetgraph;
  const plugin = runtime.getApp('matrixbitsetgraph');

  const model = mbg.createModel(mbg.createEmptyState('gapped'));
  const eSnaps = model.queryEdges();
  const subSnap = eSnaps.find(s => s.meta?.subMatrix?.min === 1 && s.meta?.subMatrix?.max === 5);
  assert.ok(subSnap);
  const resolved = plugin.layoutEngine.resolve(subSnap);

  // BitSet slots align 1:1 horizontally with indexToVertex[] slots
  for (let i = 0; i < 8; i++) {
    assert.equal(resolved.bitSlots[i].x, resolved.arraySlots[i].x);
    assert.equal(resolved.bitSlots[i].w, resolved.arraySlots[i].w);
  }

  for (const mode of ['light', 'dark']) {
    const theme = runtime.core.CORE_THEMES[mode];
    const scene = plugin.sceneCompiler.compile({
      snapA: { ...subSnap, resolved },
      snapB: null,
      t: 1,
      theme
    });

    // Sub-square frame and min/max BitSet badges are present
    assert.ok(scene.overlays.some(o => o.id === 'mbg-submatrix:frame' && o.stroke === theme.PATH_EDGE));
    assert.equal(scene.overlays.find(o => o.id === 'mbg-bit-bound-txt:1')?.text, 'min');
    assert.equal(scene.overlays.find(o => o.id === 'mbg-bit-bound-txt:5')?.text, 'max');

    // Outer cell (0, 0) outside [1..5] is dimmed; inner cell (1, 1) is not dimmed
    const outerCell = scene.records.find(r => r.id === 'mbg-cell:0:0');
    const innerCell = scene.records.find(r => r.id === 'mbg-cell:1:1');
    assert.equal(outerCell.alpha, 0.25);
    assert.equal(innerCell.alpha, 1);

    // Blue hyphen in final edges() result
    const finalSnap = eSnaps[eSnaps.length - 1];
    const finalScene = plugin.sceneCompiler.compile({
      snapA: { ...finalSnap, resolved: plugin.layoutEngine.resolve(finalSnap) },
      snapB: null,
      t: 1,
      theme
    });
    const hyphens = finalScene.overlays.filter(
      o => o.id?.startsWith('mbg-label:result-seg:') && o.text === ' - '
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
  assert.equal(byId['bitset-true'].borderColorKey, 'NODE_PTR_BORDER');
  assert.equal(byId.active.borderColorKey, 'PATH_EDGE');
  assert.equal(byId.found.borderColorKey, 'GREEN');
  assert.equal(byId.delete.borderColorKey, 'RED');

  // SVG export in both light & dark themes (8x8 and 16x16)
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
    assert.ok(svg.includes('occupiedIndices'));
    assert.ok(svg.includes('indexToVertex'));
    assert.equal(svg.includes('NaN'), false, `SVG (${mode}) must not contain NaN`);
  }

  model.selectPreset('full');
  const expSnaps = model.addVertex('I');
  engine.snapshots = engine.resolveAllSnapshots(expSnaps, engine.viewOpts);
  engine.currentSnapshotIndex = engine.snapshots.length - 1;
  const svg16 = engine.exportSvg();
  assert.ok(svg16.includes('boolean[16]'));
  assert.ok(svg16.includes('boolean[16][16]'));
  assert.equal(svg16.includes('NaN'), false);
  engine.destroy();
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const DG_FILES = [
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
  'apps/directedgraph/model.js',
  'apps/directedgraph/layout.js',
  'apps/directedgraph/adapter.js',
  'apps/directedgraph/descriptor.js',
  'apps/directedgraph/app.js'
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

test('DirectedGraph model manages asymmetric addDiEdge/deleteDiEdge, self-loops, deleteVertex incoming cleanup, and queries', () => {
  const runtime = loadAlgoStruct(DG_FILES);
  const dg = runtime.domains.directedgraph;

  const model = dg.createModel(dg.createEmptyState('sample'));
  let st = model.getState();

  assert.deepEqual(st.vertices, ['A', 'B', 'C', 'D', 'E']);
  assert.deepEqual(st.adj.A, ['B', 'C']);
  assert.deepEqual(st.adj.B, ['A', 'C', 'D']);
  assert.deepEqual(st.adj.D, []);
  assert.deepEqual(st.adj.E, []);

  // Missing destination / source preconditions match DictionaryDiGraph
  model.addDiEdge('A', 'Z');
  assert.match(model.getState().lastResult.text, /destination vertex Z is not in the graph/);
  model.addDiEdge('Z', 'A');
  assert.match(model.getState().lastResult.text, /source vertex Z is not in the graph/);

  // Adding vertex F and asymmetric directed edge E -> F (F -> E must NOT exist)
  model.addVertex('f');
  model.addDiEdge('e', 'f');
  st = model.getState();
  assert.deepEqual(st.adj.E, ['F']);
  assert.deepEqual(st.adj.F, []);

  // Self-loop E -> E is valid in DictionaryDiGraph
  model.addDiEdge('E', 'E');
  st = model.getState();
  assert.deepEqual(st.adj.E, ['E', 'F']);

  // Deleting A -> B leaves reverse edge B -> A intact
  model.deleteDiEdge('A', 'B');
  st = model.getState();
  assert.deepEqual(st.adj.A, ['C']);
  assert.deepEqual(st.adj.B, ['A', 'C', 'D']);

  // Predecessors, successors, inDegree, outDegree, vertices, edges, counts
  model.querySuccessors('B');
  assert.equal(model.getState().lastResult.text, 'successors(B) = {A, C, D}');

  model.queryPredecessors('D');
  assert.equal(model.getState().lastResult.text, 'predecessors(D) = {B, C}');

  model.queryInDegree('D');
  assert.match(model.getState().lastResult.text, /^inDegree\(D\) = 2\b/);

  model.queryOutDegree('B');
  assert.match(model.getState().lastResult.text, /^outDegree\(B\) = 3\b/);

  model.queryEdges();
  assert.match(model.getState().lastResult.text, /\(B → A\)/);
  assert.match(model.getState().lastResult.text, /\(E → E\)/);

  model.queryNumberOfVertices();
  assert.equal(model.getState().lastResult.text, 'numberOfVertices() = 6');

  model.queryNumberOfEdges();
  assert.equal(model.getState().lastResult.text, 'numberOfEdges() = 7');

  // deleteVertex(C): removes C from successorsOf first (dictRemoved), then strips incoming A->C and B->C
  const delSnaps = model.deleteVertex('C');
  assert.ok(delSnaps.some(s => (s.meta?.dictRemoved || []).includes('C')));
  assert.ok(delSnaps.some(s => (s.meta?.crossEdges || []).includes('A->C')));
  assert.ok(delSnaps.some(s => (s.meta?.crossEdges || []).includes('B->C')));
  st = model.getState();
  assert.equal(st.adj.C, undefined);
  assert.equal(st.adj.A.includes('C'), false);
  assert.equal(st.adj.B.includes('C'), false);

  model.clearGraph();
  st = model.getState();
  assert.deepEqual(st.vertices, []);
  assert.deepEqual(dg.listEdges(st), []);
});

test('DirectedGraph draws every directed edge with an arrowhead, curves antiparallel pairs, supports selfLoops, and exports SVG cleanly', () => {
  const noop = () => {};
  globalThis.addEventListener = globalThis.addEventListener || noop;
  globalThis.removeEventListener = globalThis.removeEventListener || noop;
  globalThis.requestAnimationFrame = globalThis.requestAnimationFrame || (() => 1);
  globalThis.cancelAnimationFrame = globalThis.cancelAnimationFrame || noop;
  globalThis.devicePixelRatio = 1;

  const runtime = loadAlgoStruct(DG_FILES);
  const dg = runtime.domains.directedgraph;
  const plugin = runtime.getApp('directedgraph');

  const model = dg.createModel(dg.createEmptyState('sample'));
  model.addDiEdge('E', 'E'); // also include a self-loop for scene check
  const snap = model.showCurrent('Ready')[0];
  const resolved = plugin.layoutEngine.resolve(snap);

  for (const mode of ['light', 'dark']) {
    const theme = runtime.core.CORE_THEMES[mode];
    const scene = plugin.sceneCompiler.compile({
      snapA: { ...snap, resolved },
      snapB: null,
      t: 1,
      theme
    });

    const edgeConnectors = scene.connectors.filter(c => c.id?.startsWith('dg-edge:'));
    assert.equal(edgeConnectors.length, 7);
    for (const con of edgeConnectors) {
      assert.equal(con.showHead, true, `Directed edge ${con.id} must draw an arrowhead`);
    }

    // Antiparallel A->B and B->A must curve with quadArc; single A->C uses straight line; E->E uses selfLoop
    const ab = edgeConnectors.find(c => c.id === 'dg-edge:A->B');
    const ba = edgeConnectors.find(c => c.id === 'dg-edge:B->A');
    const ac = edgeConnectors.find(c => c.id === 'dg-edge:A->C');
    const ee = edgeConnectors.find(c => c.id === 'dg-edge:E->E');
    assert.equal(ab.route, 'quadArc');
    assert.equal(ba.route, 'quadArc');
    assert.equal(ac.route, 'line');
    assert.equal(ee.route, 'selfLoop');
  }

  const engine = new runtime.core.SceneEngine(makeMockCanvas(), {
    theme: runtime.core.CORE_THEMES.light,
    layoutEngine: plugin.layoutEngine,
    sceneCompiler: plugin.sceneCompiler,
    viewOpts: plugin.initialViewOpts || {}
  });
  engine.snapshots = engine.resolveAllSnapshots([snap], engine.viewOpts);
  engine.currentSnapshotIndex = 0;

  for (const mode of ['light', 'dark']) {
    engine.setTheme(runtime.core.CORE_THEMES[mode]);
    const svg = engine.exportSvg();
    assert.ok(svg.includes('<svg ') && svg.includes('</svg>'));
    assert.ok(svg.includes('successorsOf'));
    assert.ok(svg.includes('Successor Sets'));
  assert.equal(svg.includes('NaN'), false, `SVG (${mode}) must not contain NaN`);
  }
  engine.destroy();

  const legendItems = plugin.descriptor.getLegendItems({}, runtime.core.CORE_THEMES.light);
  const byId = Object.fromEntries(legendItems.map(item => [item.id, item]));
  assert.equal(byId.vertex.borderColorKey, undefined);
  assert.equal(byId.succset.borderColorKey, undefined);
  assert.equal(byId.sink.borderColorKey, undefined);
  assert.equal(byId.active.borderColorKey, 'PATH_EDGE');
  assert.equal(byId.found.borderColorKey, 'GREEN');
  assert.equal(byId.delete.borderColorKey, 'RED');
  assert.equal(byId.edge.swatchKind, 'symbol');
  assert.equal(byId.edge.symbol, '→');
  assert.equal(byId.edge.colorKey, 'PTR_BLUE');
  assert.equal(byId['new-edge'].swatchKind, 'symbol');
  assert.equal(byId['new-edge'].symbol, '→');
  assert.equal(byId['new-edge'].colorKey, 'GREEN');
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const UG_FILES = [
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
  'apps/undirectedgraph/model.js',
  'apps/undirectedgraph/layout.js',
  'apps/undirectedgraph/adapter.js',
  'apps/undirectedgraph/descriptor.js',
  'apps/undirectedgraph/app.js'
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

test('UndirectedGraph model enforces preconditions, gap animations, non-destructive deleteVertex loop, cross-outs, and set builder queries', () => {
  const runtime = loadAlgoStruct(UG_FILES);
  const ug = runtime.domains.undirectedgraph;

  assert.equal(ug.normalizeVertexLabel(' f '), 'F');
  assert.equal(ug.normalizeVertexLabel('a1'), 'A1');
  assert.equal(ug.normalizeVertexLabel(''), null);
  assert.equal(ug.normalizeVertexLabel('12'), null);

  const model = ug.createModel(ug.createEmptyState('sample'));
  let st = model.getState();
  assert.deepEqual(st.vertices, ['A', 'B', 'C', 'D', 'E']);
  assert.deepEqual(st.adj.E, [], 'Isolated vertex E remains in dictionary with empty adjacency set');
  assert.deepEqual(ug.listEdges(st), [
    ['A', 'B'],
    ['A', 'C'],
    ['B', 'C'],
    ['B', 'D']
  ]);

  // addVertex opens gap first (hiddenVertices) before F fades in, and clears flashes at end
  const addVSnaps = model.addVertex('f');
  assert.ok(
    addVSnaps.some(s => (s.meta?.hiddenVertices || []).includes('F')),
    'addVertex should open a row gap via hiddenVertices before F appears'
  );
  st = model.getState();
  assert.deepEqual(st.vertices, ['A', 'B', 'C', 'D', 'E', 'F']);
  assert.deepEqual(st.adj.F, []);
  assert.deepEqual(addVSnaps[addVSnaps.length - 1].meta, {});

  // Self-loops are rejected
  model.addEdge('A', 'A');
  assert.equal(model.getState().adj.A.includes('A'), false);

  // addEdge requires both endpoints to exist first
  model.addEdge('A', 'Z');
  assert.equal(model.getState().adj.A.includes('Z'), false);
  assert.match(model.getState().lastResult.text, /missing Z/);

  model.addEdge('X', 'Y');
  assert.equal(model.getState().vertices.includes('X'), false);
  assert.match(model.getState().lastResult.text, /missing X and Y/);

  // Symmetric addEdge opens token slots before inserting tokens
  const addESnaps = model.addEdge('e', 'f');
  assert.ok(addESnaps.some(s => (s.meta?.hiddenSetTokens?.E || []).includes('F')));
  assert.ok(addESnaps.some(s => (s.meta?.hiddenSetTokens?.F || []).includes('E')));
  st = model.getState();
  assert.deepEqual(st.adj.E, ['F']);
  assert.deepEqual(st.adj.F, ['E']);
  assert.deepEqual(addESnaps[addESnaps.length - 1].meta, {});

  // deleteEdge removes each incidence step by step (never both simultaneously)
  const delESnaps = model.deleteEdge('E', 'F');
  const firstStepIdx = delESnaps.findIndex(s => s.state.adj.E.length === 0 && s.state.adj.F.includes('E'));
  assert.ok(firstStepIdx >= 0, 'deleteEdge must remove F from adj(E) before removing E from adj(F)');
  assert.ok(
    delESnaps.every(s => {
      const crossed = s.meta?.crossSetTokens || [];
      return !(crossed.includes('E:F') && crossed.includes('F:E'));
    }),
    'deleteEdge must never cross out E:F and F:E simultaneously'
  );
  assert.ok(delESnaps.some(s => (s.meta?.crossSetTokens || []).includes('E:F')));
  assert.ok(delESnaps.some(s => (s.meta?.crossSetTokens || []).includes('F:E')));
  assert.ok(delESnaps.some(s => (s.meta?.crossEdges || []).includes('E-F')));
  st = model.getState();
  assert.deepEqual(st.adj.E, []);
  assert.deepEqual(st.adj.F, []);
  assert.ok(st.vertices.includes('E') && st.vertices.includes('F'));
  assert.deepEqual(delESnaps[delESnaps.length - 1].meta, {});

  // Query operations
  model.querySuccessors('B');
  assert.equal(model.getState().lastResult.text, 'successors(B) = {A, C, D}');

  model.queryDegree('B');
  assert.match(model.getState().lastResult.text, /^degree\(B\) = 3\b/);

  model.queryDegree('E');
  assert.match(model.getState().lastResult.text, /^degree\(E\) = 0\b/);

  // numVertices() and numEdges()
  const nvSnaps = model.queryNumVertices();
  assert.equal(model.getState().lastResult.text, 'numVertices() = 6');
  assert.ok(nvSnaps.some(s => s.meta?.querySet?.op === 'numVertices' && s.meta?.querySet?.countValue === 6));
  assert.deepEqual(nvSnaps[nvSnaps.length - 1].meta, {});

  const neSnaps = model.queryNumEdges();
  assert.equal(model.getState().lastResult.text, 'numEdges() = 4');
  assert.ok(neSnaps.some(s => s.meta?.querySet?.op === 'numEdges'));
  assert.deepEqual(neSnaps[neSnaps.length - 1].meta, {});

  // vertices() animates accumulating keys into a set one by one
  const vSnaps = model.queryVertices();
  assert.equal(model.getState().lastResult.text, 'vertices() = {A, B, C, D, E, F}');
  assert.ok(vSnaps.some(s => s.meta?.querySet?.items?.length === 0));
  assert.ok(vSnaps.some(s => s.meta?.querySet?.items?.length === 3));
  assert.ok(vSnaps.some(s => s.meta?.querySet?.items?.length === 6));
  assert.deepEqual(vSnaps[vSnaps.length - 1].meta, {});

  // edges() scans every key and every neighbor, builds u - w, adds new edges and shows symmetric matches
  const eSnaps = model.queryEdges();
  assert.equal(
    model.getState().lastResult.text,
    'edges() = {A - B, A - C, B - C, B - D}'
  );
  assert.ok(eSnaps.some(s => s.meta?.querySet?.candidate === 'B - A' && s.meta?.querySet?.activeMode === 'MATCH'));
  assert.ok(eSnaps.some(s => s.meta?.querySet?.candidate === 'A - B' && s.meta?.querySet?.activeMode === 'NEW'));
  assert.deepEqual(eSnaps[eSnaps.length - 1].meta, {});

  // deleteVertex('B') keeps adj(B) = ['A','C','D'] COMPLETELY INTACT until final removal,
  // inspects each neighbor in adj(B), crosses out B in neighbor sets, then crosses out B's entry
  const delVSnaps = model.deleteVertex('B');
  const snapsWhileBExists = delVSnaps.filter(s => s.state.vertices.includes('B'));
  for (const s of snapsWhileBExists) {
    assert.deepEqual(
      s.state.adj.B,
      ['A', 'C', 'D'],
      'Original adjacency set adj(B) must keep all elements while B is removed from neighbors'
    );
  }
  assert.ok(snapsWhileBExists.some(s => s.meta?.setTokenRoles?.['B:A'] === 'ACTIVE'));
  assert.ok(snapsWhileBExists.some(s => (s.meta?.crossSetTokens || []).includes('A:B')));
  assert.ok(snapsWhileBExists.some(s => (s.meta?.crossKeys || []).includes('B')));
  assert.ok(snapsWhileBExists.some(s => (s.meta?.crossSets || []).includes('B')));
  assert.ok(snapsWhileBExists.some(s => (s.meta?.crossNodes || []).includes('B')));

  // Step messages describe abstract operations rather than UI mechanics
  const allStepTexts = [...addVSnaps, ...addESnaps, ...delESnaps, ...vSnaps, ...eSnaps, ...delVSnaps].map(s => s.text || '');
  for (const txt of allStepTexts) {
    assert.equal(/\b(highlight|cross out|fade|open space)\b/i.test(txt), false, `Step text uses UI jargon: ${txt}`);
  }

  st = model.getState();
  assert.equal(st.adj.B, undefined);
  assert.deepEqual(st.adj.A, ['C']);
  assert.deepEqual(st.adj.C, ['A']);
  assert.deepEqual(st.adj.D, [], 'D becomes isolated mapped to ∅ after deleting incident vertex B');
  assert.deepEqual(ug.listEdges(st), [['A', 'C']]);
  assert.deepEqual(delVSnaps[delVSnaps.length - 1].meta, {});

  // Clear empties vertices and edges
  model.clearGraph();
  st = model.getState();
  assert.deepEqual(st.vertices, []);
  assert.deepEqual(ug.listEdges(st), []);
});

test('UndirectedGraph scene renders flat borderless figures, non-obscured key highlights, red letters everywhere (including bottom results), and clickable edges', () => {
  const runtime = loadAlgoStruct(UG_FILES);
  const ug = runtime.domains.undirectedgraph;
  const plugin = runtime.getApp('undirectedgraph');

  const sampleState = ug.createEmptyState('sample');
  const model = ug.createModel(sampleState);
  const snap = model.showCurrent('Sample')[0];
  const resolved = plugin.layoutEngine.resolve(snap);

  for (const mode of ['light', 'dark']) {
    const theme = runtime.core.CORE_THEMES[mode];
    const scene = plugin.sceneCompiler.compile({
      snapA: { ...snap, resolved },
      snapB: null,
      t: 1,
      theme
    });

    // No outer rectangular frames on graph or result zones
    assert.equal(scene.records.some(r => r.id === 'ug-frame:graph'), false);
    assert.equal(scene.records.some(r => r.id === 'ug-frame:result'), false);

    // Oval enclosures are flat & borderless by default
    const keysOval = scene.records.find(r => r.id === 'ug-frame:keys-oval');
    const setsOval = scene.records.find(r => r.id === 'ug-frame:sets-oval');
    assert.equal(keysOval.cells[0].stroke, theme.TRANSPARENT);
    assert.equal(setsOval.cells[0].stroke, theme.TRANSPARENT);

    // Keys are bare red letters with transparent fill & no permanent box/circle
    const keyRecords = scene.records.filter(r => r.id.startsWith('ug-key:'));
    assert.equal(keyRecords.length, 5);
    for (const kr of keyRecords) {
      assert.equal(kr.cells[0].fill, 'transparent');
      assert.equal(kr.cells[0].stroke, undefined);
      assert.equal(kr.cells[0].textColor, theme.VAL_TEXT);
    }

    // Graph nodes are flat borderless by default and always use red letter textColor
    const nodeRecords = scene.records.filter(r => r.id.startsWith('ug-node:'));
    assert.equal(nodeRecords.length, 5);
    for (const nr of nodeRecords) {
      assert.equal(nr.stroke, theme.TRANSPARENT);
      assert.equal(nr.lineWidth, 0);
      assert.equal(nr.textColor, theme.VAL_TEXT);
    }

    // Adjacency value tokens always use red letter textColor
    const tokLabels = scene.overlays.filter(o => o.id?.startsWith('ug-tok-txt:'));
    assert.ok(tokLabels.length > 0);
    for (const tl of tokLabels) {
      assert.equal(tl.color, theme.VAL_TEXT);
    }

    // Every vertex has a separate flat borderless subset capsule (isolated E has ∅)
    const setCapsules = scene.records.filter(r => r.id.startsWith('ug-set:'));
    assert.equal(setCapsules.length, 5);
    for (const sc of setCapsules) {
      assert.equal(sc.cells[0].stroke, theme.TRANSPARENT);
    }
    const setE = setCapsules.find(r => r.id === 'ug-set:E');
    assert.equal(setE.cells[0].text, '∅');

    // Clickable edge hitboxes exist for each of the 4 sample edges
    const edgeHits = scene.records.filter(r => r.id.startsWith('ug-edge-hit:'));
    assert.equal(edgeHits.length, 4);
    for (const eh of edgeHits) {
      assert.equal(eh.interactive, true);
      assert.ok(Array.isArray(eh.payload.edge) && eh.payload.edge.length === 2);
      assert.ok(eh.hitBoxes.length >= 4);
    }

    // Key highlights apply directly to the key record cell (never an opaque overlay covering the letter),
    // and bottom result labels color vertex tokens in theme.VAL_TEXT (red)
    const succSnaps = model.querySuccessors('B');
    const succFinal = succSnaps[succSnaps.length - 1];
    const succResolved = plugin.layoutEngine.resolve(succFinal);
    const succScene = plugin.sceneCompiler.compile({
      snapA: { ...succFinal, resolved: succResolved },
      snapB: null,
      t: 1,
      theme
    });
    assert.equal(succScene.overlays.some(o => o.id?.startsWith('ug-key-hl:')), false);
    const keyB = succScene.records.find(r => r.id === 'ug-key:B');
    assert.equal(keyB.cells[0].fill, theme.NODE_VAL_BG);
    assert.equal(keyB.cells[0].stroke, theme.GREEN);
    assert.equal(keyB.cells[0].textColor, theme.VAL_TEXT);

    const redResultTokens = succScene.overlays.filter(
      o => o.id?.startsWith('ug-label:result-seg:') && o.color === theme.VAL_TEXT
    );
    assert.deepEqual(redResultTokens.map(o => o.text), ['B', 'A', 'C', 'D']);

    // edges() renders "u - v" with blue hyphen in both querySet overlays and bottom result bar
    const edgeQueryModel = ug.createModel(ug.createEmptyState('sample'));
    const edgeQuerySnaps = edgeQueryModel.queryEdges();
    const candSnap = edgeQuerySnaps.find(s => s.meta?.querySet?.candidate === 'A - B' && (s.meta?.querySet?.items || []).length > 0);
    assert.ok(candSnap);
    const candScene = plugin.sceneCompiler.compile({
      snapA: { ...candSnap, resolved: plugin.layoutEngine.resolve(candSnap) },
      snapB: null,
      t: 1,
      theme
    });
    const candHyphen = candScene.overlays.find(o => o.id === 'ug-qset:cand:p1');
    assert.equal(candHyphen?.text, ' - ');
    assert.equal(candHyphen?.color, theme.PTR_BLUE);
    assert.equal(candScene.overlays.find(o => o.id === 'ug-qset:cand:p0')?.color, theme.VAL_TEXT);
    assert.equal(candScene.overlays.find(o => o.id === 'ug-qset:cand:p2')?.color, theme.VAL_TEXT);

    const itemHyphen = candScene.overlays.find(o => o.id === 'ug-qset:item:0:p1');
    assert.equal(itemHyphen?.text, ' - ');
    assert.equal(itemHyphen?.color, theme.PTR_BLUE);

    const edgeFinalSnap = edgeQuerySnaps[edgeQuerySnaps.length - 1];
    const edgeFinalScene = plugin.sceneCompiler.compile({
      snapA: { ...edgeFinalSnap, resolved: plugin.layoutEngine.resolve(edgeFinalSnap) },
      snapB: null,
      t: 1,
      theme
    });
    const resultHyphens = edgeFinalScene.overlays.filter(
      o => o.id?.startsWith('ug-label:result-seg:') && o.text === ' - '
    );
    assert.equal(resultHyphens.length, 4);
    for (const h of resultHyphens) {
      assert.equal(h.color, theme.PTR_BLUE);
    }
  }

  // Legend item borders match actual canvas defaults and highlight rings
  const legendItems = plugin.descriptor.getLegendItems({}, runtime.core.CORE_THEMES.light);
  const byId = Object.fromEntries(legendItems.map(item => [item.id, item]));
  assert.equal(byId.vertex.borderColorKey, undefined);
  assert.equal(byId.adjset.borderColorKey, undefined);
  assert.equal(byId.isolated.borderColorKey, undefined);
  assert.equal(byId.active.borderColorKey, 'PATH_EDGE');
  assert.equal(byId.found.borderColorKey, 'GREEN');
  assert.equal(byId.delete.borderColorKey, 'RED');
  assert.equal(byId.edge.colorKey, 'PTR_BLUE');
  assert.ok(byId.edge.label.includes('u - v'));
});

test('SceneEngine.exportSvg renders UndirectedGraph cleanly in light and dark themes without NaN', () => {
  const noop = () => {};
  globalThis.addEventListener = globalThis.addEventListener || noop;
  globalThis.removeEventListener = globalThis.removeEventListener || noop;
  globalThis.requestAnimationFrame = globalThis.requestAnimationFrame || (() => 1);
  globalThis.cancelAnimationFrame = globalThis.cancelAnimationFrame || noop;
  globalThis.devicePixelRatio = 1;

  const runtime = loadAlgoStruct(UG_FILES);
  const plugin = runtime.getApp('undirectedgraph');
  const initial = plugin.buildInitial();

  const engine = new runtime.core.SceneEngine(makeMockCanvas(), {
    theme: runtime.core.CORE_THEMES.light,
    layoutEngine: plugin.layoutEngine,
    sceneCompiler: plugin.sceneCompiler,
    viewOpts: plugin.initialViewOpts || {}
  });
  engine.snapshots = engine.resolveAllSnapshots(initial.snapshots, engine.viewOpts);
  engine.currentSnapshotIndex = 0;

  const svgLight = engine.exportSvg();
  assert.ok(svgLight.includes('<svg '));
  assert.ok(svgLight.includes('∅'));
  assert.ok(!svgLight.includes('[object Object]'));
  assert.ok(!svgLight.includes('NaN'));

  engine.setTheme(runtime.core.CORE_THEMES.dark);
  const svgDark = engine.exportSvg({ mode: 'viewport', includeBackground: true });
  assert.ok(svgDark.includes('<svg '));
  assert.ok(!svgDark.includes('[object Object]'));
  assert.ok(!svgDark.includes('NaN'));
  engine.destroy();
});

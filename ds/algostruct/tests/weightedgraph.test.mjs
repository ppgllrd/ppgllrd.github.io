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
    'shared/js/families/graphLayout.js',
    'apps/weightedgraph/model.js',
    'apps/weightedgraph/layout.js',
    'apps/weightedgraph/adapter.js',
    'apps/weightedgraph/descriptor.js',
    'apps/weightedgraph/app.js'
  ];

  for (const rel of files) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    vm.runInContext(code, sandbox, { filename: rel });
  }
  return sandbox.AlgoStruct;
}

const plain = v => JSON.parse(JSON.stringify(v));

test('weightedgraph model: addVertex, symmetric addEdge, self-loop rejection, overwrite, missing vertex', () => {
  const AlgoStruct = loadRuntime();
  const wg = AlgoStruct.domains.weightedgraph;
  const model = wg.createModel(wg.createEmptyState(null));

  model.addVertex('A');
  model.addVertex('B');
  model.addVertex('C');
  assert.deepEqual(plain(model.getState().vertices), ['A', 'B', 'C']);

  // Reject self-loop
  const loopSnaps = model.addEdge('A', 'A', 5);
  assert.equal(wg.listEdges(model.getState()).length, 0);
  assert.match(loopSnaps[0].meta.resultText, /simple graph|u ≠ v/i);

  // Reject missing vertex after confirming u exists
  const missSnaps = model.addEdge('A', 'Z', 3);
  assert.equal(wg.listEdges(model.getState()).length, 0);
  assert.match(missSnaps[0].meta.resultText, /Found d\[A\]/);
  assert.ok(missSnaps.some(s => /GraphException.*Z/i.test(s.meta.resultText)));

  // Symmetric insert happens incrementally: d[A] first, then d[B]
  const addEdgeSnaps = model.addEdge('A', 'B', 4);
  const st1 = model.getState();
  assert.deepEqual(plain(st1.adj.A), [{ v: 'B', w: 4 }]);
  assert.deepEqual(plain(st1.adj.B), [{ v: 'A', w: 4 }]);
  assert.deepEqual(plain(st1.adj.C), []);
  const onlyFirstUpdated = addEdgeSnaps.some(
    s => (s.state.adj.A || []).some(e => e.v === 'B' && e.w === 4) && !(s.state.adj.B || []).some(e => e.v === 'A')
  );
  assert.equal(onlyFirstUpdated, true, 'addEdge should update d[u] before d[v]');

  // Overwrite weight symmetrically in two incremental steps
  const updSnaps = model.addEdge('B', 'A', 12);
  const st2 = model.getState();
  assert.deepEqual(plain(st2.adj.A), [{ v: 'B', w: 12 }]);
  assert.deepEqual(plain(st2.adj.B), [{ v: 'A', w: 12 }]);
  assert.equal(wg.listEdges(st2).length, 1);
  const onlyFirstOverwritten = updSnaps.some(
    s => wg.getEdgeEntry(s.state, 'B', 'A')?.w === 12 && wg.getEdgeEntry(s.state, 'A', 'B')?.w === 4
  );
  assert.equal(onlyFirstOverwritten, true, 'addEdge overwrite should update d[u] before d[v]');
});

test('weightedgraph model: deleteEdge is sequential and deleteVertex removes vertex entry LAST after cleaning all inner dictionaries', () => {
  const AlgoStruct = loadRuntime();
  const wg = AlgoStruct.domains.weightedgraph;
  const model = wg.createModel(wg.createEmptyState('sample'));

  // Delete edge A-B removes from d[A] FIRST, keeping A in d[B] until second phase
  const delEdgeSnaps = model.deleteEdge('A', 'B');
  const stAfterEdgeDel = model.getState();
  assert.ok(stAfterEdgeDel.vertices.includes('A'));
  assert.ok(stAfterEdgeDel.vertices.includes('B'));
  assert.equal(wg.getEdgeEntry(stAfterEdgeDel, 'A', 'B'), null);
  assert.equal(wg.getEdgeEntry(stAfterEdgeDel, 'B', 'A'), null);
  const onlyFirstDeleted = delEdgeSnaps.some(
    s => !wg.getEdgeEntry(s.state, 'A', 'B') && Boolean(wg.getEdgeEntry(s.state, 'B', 'A'))
  );
  assert.equal(onlyFirstDeleted, true, 'deleteEdge should delete from d[u] before d[v]');

  // Delete vertex B scans all other inner dictionaries FIRST and removes B's own entry LAST
  const delVertSnaps = model.deleteVertex('B');
  const stAfterVertDel = model.getState();
  assert.ok(!stAfterVertDel.vertices.includes('B'));
  assert.equal(stAfterVertDel.adj.B, undefined);
  for (const v of stAfterVertDel.vertices) {
    assert.ok(!stAfterVertDel.adj[v].some(e => e.v === 'B'), `Stale reference to B in d[${v}]`);
  }

  let lastCrossTokenIdx = -1;
  let crossKeyBIdx = -1;
  let firstWithoutBIdx = -1;
  delVertSnaps.forEach((s, idx) => {
    if (s.meta.crossTokens && Object.values(s.meta.crossTokens).some(arr => arr.includes('B'))) {
      lastCrossTokenIdx = idx;
      assert.ok(s.state.vertices.includes('B'), 'Vertex B must still be in dictionaryOf while removing B from other inner dicts');
    }
    if (s.meta.crossKeys && s.meta.crossKeys.includes('B')) {
      crossKeyBIdx = idx;
      assert.ok(s.state.vertices.includes('B'), 'Vertex B is crossed out right before final removal');
    }
    if (firstWithoutBIdx === -1 && !s.state.vertices.includes('B')) {
      firstWithoutBIdx = idx;
    }
  });
  assert.ok(lastCrossTokenIdx >= 0, 'deleteVertex should cross out removed inner-dictionary tokens');
  assert.ok(crossKeyBIdx > lastCrossTokenIdx, 'deleteVertex must cross out vertex B entry AFTER cleaning all inner dicts');
  assert.ok(firstWithoutBIdx > crossKeyBIdx, 'deleteVertex must remove B from dictionaryOf LAST');
  assert.ok(
    !delVertSnaps.some(s => s.meta.keyRoles?.E === 'ACTIVE'),
    'deleteVertex should iterate ONLY over neighbors of B, skipping non-neighbor E'
  );
  assert.ok(
    delVertSnaps.some(s => s.meta.tokenRoles?.B?.C === 'ACTIVE' && s.meta.keyRoles?.C === 'ACTIVE'),
    'deleteVertex should highlight neighbor C inside d[B] while cleaning d[C]'
  );
});

test('weightedgraph model: incremental querySet animations for successors, vertices, edges, numberOfVertices, numberOfEdges', () => {
  const AlgoStruct = loadRuntime();
  const wg = AlgoStruct.domains.weightedgraph;
  const model = wg.createModel(wg.createEmptyState('sample'));

  const succSnaps = model.querySuccessors('A');
  assert.ok(succSnaps.some(s => s.meta.querySet?.op === 'successors' && s.meta.querySet.items.length === 1));
  assert.ok(succSnaps.some(s => s.meta.querySet?.op === 'successors' && s.meta.querySet.items.length === 2));
  assert.equal(model.getState().lastResult.text, 'successors(A) = { (B, 4), (C, 2) }');

  const vertSnaps = model.queryVertices();
  assert.ok(vertSnaps.some(s => s.meta.querySet?.op === 'vertices' && s.meta.querySet.items.length === 3));
  assert.equal(model.getState().lastResult.text, 'vertices() = { A, B, C, D, E }');

  const edgeSnaps = model.queryEdges();
  assert.ok(edgeSnaps.some(s => s.meta.querySet?.op === 'edges' && s.meta.querySet.activeMode === 'NEW'));
  assert.ok(edgeSnaps.some(s => s.meta.querySet?.op === 'edges' && s.meta.querySet.activeMode === 'MATCH'));

  const numVertSnaps = model.queryNumVertices();
  assert.ok(numVertSnaps.some(s => s.meta.querySet?.op === 'numVertices' && s.meta.querySet.countValue === 5));

  const numEdgesSnaps = model.queryNumEdges();
  assert.ok(numEdgesSnaps.some(s => s.meta.querySet?.op === 'numEdges' && s.meta.querySet.items[0]?.includes('/ 2 = 4')));

  // Compile a live querySet snapshot in both light and dark themes
  const app = AlgoStruct.getApp('weightedgraph');
  const qSnap = edgeSnaps.find(s => s.meta.querySet?.op === 'edges' && s.meta.querySet.activeMode === 'MATCH');
  const qRes = wg.WeightedGraphLayout.resolve(qSnap);
  for (const mode of ['light', 'dark']) {
    const theme = AlgoStruct.core.CORE_THEMES[mode];
    const qScene = app.sceneCompiler.compile({
      snapA: { state: qSnap.state, resolved: qRes, meta: qSnap.meta },
      snapB: null,
      t: 1,
      theme,
      hoveredRecordId: null
    });
    assert.ok(qScene.overlays.some(o => o.id === 'wg-qset:label'));
    assert.ok(qScene.overlays.some(o => o.id === 'wg-qset:tag-bg'));
  }

  model.randomize();
  const randSt = model.getState();
  assert.ok(randSt.vertices.length >= 5);
  for (const u of randSt.vertices) {
    for (const e of randSt.adj[u]) {
      assert.notEqual(u, e.v, 'No self-loops in random weighted graph');
      const rev = wg.getEdgeEntry(randSt, e.v, u);
      assert.ok(rev && rev.w === e.w, 'Random weighted graph edges must be symmetric');
    }
  }

  model.clearGraph();
  assert.equal(model.getState().vertices.length, 0);
  assert.equal(wg.listEdges(model.getState()).length, 0);
});

test('weightedgraph scene: arrow notation tokens, weight pills, edge hover symmetric highlight, light/dark SVG', () => {
  const AlgoStruct = loadRuntime();
  const wg = AlgoStruct.domains.weightedgraph;
  const app = AlgoStruct.getApp('weightedgraph');
  assert.ok(app, 'weightedgraph app should be registered');

  const initial = app.buildInitial();
  const resolved = wg.WeightedGraphLayout.resolve({ state: initial.state, meta: {} });

  for (const mode of ['light', 'dark']) {
    const theme = AlgoStruct.core.CORE_THEMES[mode];
    const scene = app.sceneCompiler.compile({
      snapA: { state: initial.state, resolved, meta: {} },
      snapB: null,
      t: 1,
      theme,
      hoveredRecordId: 'wg-edge-hit:A-B'
    });

    // Right oval uses arrow notation " → "
    const arrowLabels = scene.overlays.filter(o => o.id?.startsWith('wg-tok-arr:'));
    assert.ok(arrowLabels.length >= 8, 'Should render arrow labels for all symmetric inner-dict entries');
    for (const lbl of arrowLabels) {
      assert.equal(lbl.text.trim(), '→');
    }

    // Centered weight pills on edges
    const weightPills = scene.overlays.filter(o => o.id?.startsWith('wg-edge-w:'));
    assert.equal(weightPills.length, 4, 'Sample graph has 4 undirected weighted edges');
    const abPill = weightPills.find(o => o.id === 'wg-edge-w:A-B');
    assert.equal(abPill.text, '4');

    // Edge hit record carries [u, v, w] payload
    const abHit = scene.records.find(r => r.id === 'wg-edge-hit:A-B');
    assert.deepEqual(plain(abHit?.payload?.edge), ['A', 'B', 4]);

    // Hovering edge A-B highlights BOTH symmetric inner-dictionary entries (A:B and B:A)
    const hlAB = scene.overlays.find(o => o.id === 'wg-tok-hl:A:B');
    const hlBA = scene.overlays.find(o => o.id === 'wg-tok-hl:B:A');
    assert.ok(hlAB, 'Hovering A-B must highlight A -> B token');
    assert.ok(hlBA, 'Hovering A-B must highlight B -> A token');
    assert.equal(hlAB.stroke, theme.RING_FOCUS);
    assert.equal(hlBA.stroke, theme.RING_FOCUS);

    // Export SVG contains no NaN coordinates
    if (typeof AlgoStruct.core.exportSceneToSVG === 'function') {
      const svg = AlgoStruct.core.exportSceneToSVG(scene, theme);
      assert.ok(svg.includes('<svg'));
      assert.ok(!svg.includes('NaN'), `SVG for ${mode} must not contain NaN`);
    }
  }
});

test('weightedgraph sources contain no hardcoded hex/rgb colors', () => {
  const files = ['model.js', 'layout.js', 'adapter.js', 'descriptor.js', 'app.js'];
  const colorRe = /#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(/;
  for (const file of files) {
    const src = fs.readFileSync(path.join(ROOT, 'apps/weightedgraph', file), 'utf8');
    assert.equal(colorRe.test(src), false, `apps/weightedgraph/${file} must not hardcode hex/rgb colors`);
  }
});

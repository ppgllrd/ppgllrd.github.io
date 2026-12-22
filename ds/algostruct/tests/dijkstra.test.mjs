import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function loadDijkstraRuntime(extraGlobals) {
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
  if (extraGlobals) Object.assign(sandbox, extraGlobals);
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
    'shared/js/families/graphTraversalCommon.js',
    'apps/dijkstra/model.js',
    'apps/dijkstra/layout.js',
    'apps/dijkstra/adapter.js',
    'apps/dijkstra/descriptor.js',
    'apps/dijkstra/app.js'
  ];

  for (const rel of files) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    vm.runInContext(code, sandbox, { filename: rel });
  }
  return sandbox.AlgoStruct;
}

function makeFakeCanvas() {
  const noop = () => {};
  const ctx = {
    save: noop,
    restore: noop,
    setTransform: noop,
    translate: noop,
    scale: noop,
    rotate: noop,
    clearRect: noop,
    fillRect: noop,
    strokeRect: noop,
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
    clip: noop,
    setLineDash: noop,
    fillText: noop,
    strokeText: noop,
    measureText: text => ({ width: String(text).length * 8 }),
    globalAlpha: 1,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    font: '14px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic'
  };
  return {
    width: 1200,
    height: 700,
    style: {},
    getContext: () => ctx,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1200, height: 700 }),
    addEventListener: noop,
    removeEventListener: noop
  };
}

const plain = v => JSON.parse(JSON.stringify(v));

test('Dijkstra traces extension-based algorithm on sample preset (PQ of (from,to,cost), finalized-only dict, lazy skip)', () => {
  const AlgoStruct = loadDijkstraRuntime();
  const domain = AlgoStruct.domains.dijkstra;
  const model = domain.createModel(domain.createEmptyState('sample', 'A', 'E', false, null, true));

  const scenes = model.runDijkstra('A');
  const st = plain(model.getState());

  assert.equal(st.hasRun, true);
  assert.equal(st.paths, true);
  assert.deepEqual(st.finalized, ['A', 'B', 'D', 'C', 'E']);
  assert.deepEqual(st.distances, { A: 0, B: 3, D: 5, C: 7, E: 9 });
  assert.deepEqual(st.predecessors, { A: null, B: 'A', D: 'B', C: 'B', E: 'D' });
  assert.equal(st.treeEdges.length, 4);

  // Init enqueues (null, A, 0) with empty finalized set and empty dictionary
  const initEnqueue = scenes.find(
    s => s.pqAction === 'add' && s.pq.length === 1 && s.pq[0].from === null && s.pq[0].to === 'A' && s.pq[0].cost === 0
  );
  assert.ok(initEnqueue, 'Should enqueue (null, A, 0) during initialization');
  assert.deepEqual(plain(initEnqueue.finalized), [], 'Source must not be finalized until dequeued');
  assert.deepEqual(plain(initEnqueue.dictOrder), [], 'Dictionary must remain empty until a vertex is finalized');

  // Dictionary only holds finalized vertices throughout the entire trace
  for (const s of scenes) {
    assert.ok(
      s.dictOrder.length <= s.finalized.length,
      `Dictionary (${s.dictOrder.length}) must never contain unfinalized vertices (${s.finalized.length})`
    );
  }

  // Pseudocode uses `if to ∉ finalized:` block without `continue`
  assert.equal(domain.DIJKSTRA_PSEUDOCODE[5].text, 'if to ∉ finalized:');
  assert.equal(domain.DIJKSTRA_PSEUDOCODE[5].isIfCheck, true);
  assert.equal(domain.DIJKSTRA_PSEUDOCODE.some(l => l.text.includes('continue')), false);
  assert.equal(domain.DIJKSTRA_PSEUDOCODE[6].inIfBody, true);
  assert.equal(domain.DIJKSTRA_PSEUDOCODE[6].indent, 3);
  assert.equal(domain.DIJKSTRA_PSEUDOCODE[9].indent, 4);

  // Obsolete extensions skipped via if to ∉ finalized -> false
  const obsoleteScenes = scenes.filter(s => s.alreadyVisited && s.currentExt);
  const obsolete = obsoleteScenes.map(s => `${s.currentExt.from}->${s.currentExt.to}(${s.currentExt.cost})`);
  assert.deepEqual(plain(obsolete), ['A->D(7)', 'D->C(10)', 'C->E(13)']);
  assert.ok(obsoleteScenes.every(s => s.text.includes('∉ finalized: false') && !s.text.includes('continue')));
  assert.ok(scenes.some(s => s.activeLine === 6 && s.text.includes('∉ finalized (true)')));

  // Bubble-up sort emitted when (B, D, 5) jumps ahead of (A, D, 7) & (B, C, 7)
  assert.ok(scenes.some(s => s.pqAction === 'sort' && s.sortingItemId));

  // pathTo(E) yields A -> B -> D -> E with cost 9
  const pathScenes = model.runPathTo('E');
  const stAfter = plain(model.getState());
  assert.deepEqual(stAfter.lastPath, ['A', 'B', 'D', 'E']);
  assert.equal(stAfter.lastPathCost, 9);
  assert.equal(pathScenes[pathScenes.length - 1].pathTrace.complete, true);
  assert.equal(pathScenes[pathScenes.length - 1].pathTrace.dictJumps.length, 3);
});

test('Dijkstra supports directed mode, random graph generation, and disconnected unreachable reporting', () => {
  const AlgoStruct = loadDijkstraRuntime();
  const domain = AlgoStruct.domains.dijkstra;

  // Directed mode on sample starting from E (sink vertex: no outgoing edges)
  const dirModel = domain.createModel(domain.createEmptyState('sample', 'E', 'A', true, null, true));
  const dirScenes = dirModel.runDijkstra('E');
  const dirState = plain(dirModel.getState());
  assert.deepEqual(dirState.finalized, ['E']);
  assert.ok(dirScenes[dirScenes.length - 1].text.includes('4 vertices unreachable'));

  // Disconnected preset
  const discModel = domain.createModel(domain.createEmptyState('disconnected', 'A', 'Y', false, null, true));
  discModel.runDijkstra('A');
  assert.deepEqual(plain(discModel.getState().finalized).sort(), ['A', 'B', 'C', 'D']);
  const unreach = discModel.runPathTo('Y');
  assert.equal(unreach[0].pathTrace.notReachable, true);
  assert.equal(discModel.getState().lastPath, null);

  // Deterministic random graph generator
  let seed = 42;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const randModel = domain.createModel(domain.createEmptyState('sample'));
  randModel.generateRandom(rng);
  const randSt = randModel.getState();
  assert.equal(randSt.presetId, 'random');
  assert.ok(randSt.customGraph.nodes.length >= 6 && randSt.customGraph.nodes.length <= 8);
  randModel.runDijkstra(randSt.source);
  assert.equal(randModel.getState().finalized.length, randSt.customGraph.nodes.length);
});

test('all 5 Dijkstra presets keep fixed bounds, reclaim pseudocode space, and export clean SVG without NaN', () => {
  const AlgoStruct = loadDijkstraRuntime();
  const domain = AlgoStruct.domains.dijkstra;
  const layout = domain.DijkstraLayout;
  const compiler = domain.DijkstraSceneCompiler;
  const plugin = AlgoStruct.getApp('dijkstra');
  const light = AlgoStruct.core.CORE_THEMES.light;

  const zonesWithPseudo = layout.getZones({ showPseudocode: true, showPaths: true });
  const zonesNoPseudo = layout.getZones({ showPseudocode: false, showPaths: true });
  const zonesCostOnly = layout.getZones({ showPseudocode: true, showPaths: false });
  assert.ok(zonesWithPseudo.pseudocode !== null);
  assert.equal(zonesNoPseudo.pseudocode, null);
  assert.ok(zonesNoPseudo.pq.h > zonesWithPseudo.pq.h);
  assert.ok(zonesNoPseudo.graph.w > zonesWithPseudo.graph.w);
  assert.equal(zonesCostOnly.tree, null);
  assert.ok(zonesCostOnly.graph.w > zonesWithPseudo.graph.w);
  assert.ok(zonesCostOnly.order.w > zonesWithPseudo.order.w);

  for (const preset of domain.DIJKSTRA_PRESETS) {
    for (const directed of [false, true]) {
      const model = domain.createModel(domain.createEmptyState(preset.id, null, null, directed, null, true));
      const scenes = model.runDijkstra(preset.defaultSource);
      assert.ok(scenes.length >= 3);
      const last = scenes[scenes.length - 1];
      const resolved = layout.resolve(last, { showPseudocode: true, showPaths: true });
      assert.deepEqual(plain(resolved.bounds), plain(layout.FIXED_BOUNDS));
      const compiled = compiler.compile({
        snapA: { meta: last, resolved },
        snapB: null,
        t: 0,
        theme: light,
        viewOpts: { showPseudocode: true, showPaths: true }
      });
      assert.ok(compiled.records.length >= preset.nodes.length);
    }
  }

  // SVG export test
  const model = domain.createModel(domain.createEmptyState('dense', '1', '4', false, null, true));
  const scenes = model.runDijkstra('1');
  const snaps = AlgoStruct.core.TraceRecorder.fromMetaSnapshots(scenes, {
    getState: () => model.getState(),
    defaultStatus: 'update'
  });
  const engine = new AlgoStruct.core.SceneEngine(makeFakeCanvas(), {
    layoutEngine: plugin.layoutEngine,
    sceneCompiler: plugin.sceneCompiler,
    themes: plugin.themes,
    initialViewOpts: { showPseudocode: true, showPaths: true }
  });
  engine.snapshots = engine.resolveAllSnapshots(snaps);
  engine.currentIndex = engine.snapshots.length - 1;

  const svg1 = engine.exportSvg();
  assert.ok(svg1.includes('<svg ') && svg1.includes('</svg>'));
  assert.ok(svg1.includes('Dijkstra Pseudocode'));
  assert.ok(svg1.includes('Spanning Tree'));
  assert.ok(svg1.includes('Dictionary (cost, parent)'));
  assert.equal(svg1.includes('NaN'), false);

  engine.viewOpts = { showPseudocode: false, showPaths: true };
  engine.snapshots = engine.resolveAllSnapshots(snaps);
  const svg2 = engine.exportSvg();
  assert.equal(svg2.includes('Dijkstra Pseudocode'), false);
  assert.equal(svg2.includes('NaN'), false);
});

test('Dijkstra renders all vertex labels in red (VAL_TEXT), all arrows in blue (PTR_BLUE), topConnectors dequeue, and right-side dict arrows', () => {
  const AlgoStruct = loadDijkstraRuntime();
  const domain = AlgoStruct.domains.dijkstra;
  const layout = domain.DijkstraLayout;
  const compiler = domain.DijkstraSceneCompiler;
  const light = AlgoStruct.core.CORE_THEMES.light;
  const dark = AlgoStruct.core.CORE_THEMES.dark;
  const zones = layout.getZones({ showPseudocode: true, showPaths: true });

  assert.equal(domain.descriptor.drawerTitle, 'Inspector');
  assert.ok(JSON.stringify(domain.descriptor.helpSections).includes('O((|V| + |E|) log |V|)'));

  for (const item of domain.descriptor.getLegendItems({ showPaths: true }, light)) {
    assert.ok(['dot', 'line', 'dashedLine', 'colorBox'].includes(item.swatchKind));
    assert.ok(light[item.colorKey] && dark[item.colorKey]);
  }

  const model = domain.createModel(domain.createEmptyState('sample', 'A', 'E', false, null, true));
  const scenes = model.runDijkstra('A');
  const vertexIds = new Set(['A', 'B', 'C', 'D', 'E']);

  // Mid-interpolation dequeue uses BLUE quadArc in topConnectors
  const popIdx = scenes.findIndex(s => s.pqAction === 'pop' && s.currentExt?.to === 'B');
  assert.ok(popIdx > 0);
  const popFrame = compiler.compile({
    snapA: { meta: scenes[popIdx - 1], resolved: layout.resolve(scenes[popIdx - 1], { showPseudocode: true, showPaths: true }) },
    snapB: { meta: scenes[popIdx], resolved: layout.resolve(scenes[popIdx], { showPseudocode: true, showPaths: true }) },
    t: 0.45,
    theme: light,
    viewOpts: { showPseudocode: true, showPaths: true }
  });
  const topArc = popFrame.topConnectors.find(c => c.route === 'quadArc');
  assert.ok(topArc, 'Dequeue arrow must be in topConnectors');
  assert.equal(topArc.color, light.HANDLE_ARROW, 'Dequeue arrow must use HANDLE_ARROW');
  assert.equal(popFrame.overlays.filter(o => o.kind === 'strokeRect').length, 0);

  // Every vertex text overlay inside PQ, Current, finalized, and dict is RED (VAL_TEXT)
  for (const ov of popFrame.overlays) {
    if (ov.kind !== 'textLabel') continue;
    const inPseudo =
      ov.x >= zones.pseudocode.x &&
      ov.x <= zones.pseudocode.x + zones.pseudocode.w &&
      ov.y >= zones.pseudocode.y &&
      ov.y <= zones.pseudocode.y + zones.pseudocode.h;
    if (inPseudo) continue;
    if (vertexIds.has(ov.text)) {
      assert.equal(ov.color, light.VAL_TEXT, `Vertex label "${ov.text}" must be red (VAL_TEXT)`);
    }
    assert.ok(!String(ov.text).includes('→') || String(ov.text).startsWith('Path:'), `Unexpected Unicode arrow in overlay "${ov.text}"`);
  }
  const dijkInlineArrows = popFrame.topConnectors.filter(c => c.inlineArrow);
  assert.ok(dijkInlineArrows.length > 0, 'Dijkstra should emit vector inline arrows in topConnectors');
  assert.ok(
    dijkInlineArrows.every(c => c.route === 'line' && c.showHead && c.color === light.PTR_BLUE),
    'All Dijkstra inline vector arrows must be blue (PTR_BLUE)'
  );

  // Finalize step emits circleFlash without blue focus ring
  const finA = scenes.find(s => s.newFinalized === 'A');
  const compiledFin = compiler.compile({
    snapA: { meta: finA, resolved: layout.resolve(finA, { showPseudocode: true, showPaths: true }) },
    snapB: null,
    t: 0,
    theme: dark,
    viewOpts: { showPseudocode: true, showPaths: true }
  });
  assert.equal(compiledFin.animated, true);
  assert.ok(compiledFin.overlays.some(o => o.kind === 'circleFlash'));
  assert.equal(compiledFin.records.find(r => r.id === 'graph-node-A').ringColor, null);

  // Dictionary pathTo arrows are BLUE, right-side, uniform width, outgoing Y > incoming Y
  const pathScenes = model.runPathTo('E');
  const finalPath = pathScenes[pathScenes.length - 1];
  const compiledPath = compiler.compile({
    snapA: { meta: finalPath, resolved: layout.resolve(finalPath, { showPseudocode: true, showPaths: true }) },
    snapB: null,
    t: 0,
    theme: light,
    viewOpts: { showPseudocode: true, showPaths: true }
  });
  const dictPolys = compiledPath.connectors.filter(c => c.route === 'polyline');
  assert.equal(dictPolys.length, 3);
  const laneXs = new Set(dictPolys.map(p => Number(p.points[1].x.toFixed(3))));
  assert.equal(laneXs.size, 1);
  for (const poly of dictPolys) {
    assert.equal(poly.color, light.PTR_BLUE, 'Dictionary pathTo arrow must be blue');
    assert.ok(poly.points[1].x > poly.points[0].x);
    assert.ok(poly.points[3].x < poly.points[2].x);
    assert.ok(poly.cornerRadius > 0);
  }
  const graphNodeE = compiledPath.records.find(r => r.id === 'graph-node-E');
  assert.ok(graphNodeE && graphNodeE.interactive === true, 'Graph vertex must be interactive for click-to-pathTo');
  assert.equal(graphNodeE.payload?.vertex, 'E');
  assert.equal(graphNodeE.payload?.visited, true);

  for (let i = 0; i < dictPolys.length - 1; i++) {
    assert.ok(
      dictPolys[i + 1].points[0].y < dictPolys[i].points[3].y,
      'Outgoing arrow must exit above incoming arrow on shared dictionary row'
    );
  }

  // Spanning tree pathTo curved arcs are also BLUE
  const treeArcs = compiledPath.connectors.filter(c => c.route === 'quadArc');
  assert.equal(treeArcs.length, 3);
  for (const arc of treeArcs) {
    assert.equal(arc.color, light.PTR_BLUE, 'Spanning tree pathTo arrow must be blue');
  }
  const graphNodeA = compiledPath.records.find(r => r.id === 'graph-node-A');
  assert.equal(graphNodeA.ringColor, light.PTR_BLUE, 'Current pathTo graph vertex must show blue focus ring');
  const pathBannerY = zones.order.y + zones.order.h + 15;
  const pathArrows = compiledPath.topConnectors.filter(c => c.inlineArrow && Math.abs(c.y1 - pathBannerY) < 0.01);
  assert.equal(pathArrows.length, 3, 'Dijkstra Path banner should render 3 drawn blue vector arrows for A -> B -> D -> E');
  assert.ok(pathArrows.every(c => c.route === 'line' && c.showHead && c.color === light.PTR_BLUE));

  model.clearPath();
  assert.equal(model.getState().lastPath, null);
  assert.equal(model.getState().lastPathCost, null);

  // Directed mode emits showHead: true on graph edges and renders arrowheads in SVG export
  const dirModel = domain.createModel(domain.createEmptyState('sample', 'A', 'E', true, null, true));
  const dirScenes = dirModel.runDijkstra('A');
  const dirLast = dirScenes[dirScenes.length - 1];
  const dirResolved = layout.resolve(dirLast, { showPseudocode: true, showPaths: true });
  const dirCompiled = compiler.compile({
    snapA: { meta: dirLast, resolved: dirResolved },
    snapB: null,
    t: 0,
    theme: light,
    viewOpts: { showPseudocode: true, showPaths: true }
  });
  const dirEdgeCons = dirCompiled.backConnectors.filter(
    c =>
      (c.route === 'line' || c.route === 'quadArc') &&
      c.x1 >= zones.graph.x &&
      c.x1 <= zones.graph.x + zones.graph.w &&
      c.y1 >= zones.graph.y &&
      c.y1 <= zones.graph.y + zones.graph.h
  );
  assert.equal(dirEdgeCons.length, dirLast.graph.edges.length, 'Every directed graph edge must emit a connector');
  assert.ok(dirEdgeCons.every(c => c.showHead === true), 'All directed graph edges must enable showHead');

  const plugin = AlgoStruct.getApp('dijkstra');
  const dirSnaps = AlgoStruct.core.TraceRecorder.fromMetaSnapshots(dirScenes, {
    getState: () => dirModel.getState(),
    defaultStatus: 'update'
  });
  const dirEngine = new AlgoStruct.core.SceneEngine(makeFakeCanvas(), {
    layoutEngine: plugin.layoutEngine,
    sceneCompiler: plugin.sceneCompiler,
    themes: plugin.themes,
    initialViewOpts: { showPseudocode: true, showPaths: true }
  });
  dirEngine.snapshots = dirEngine.resolveAllSnapshots(dirSnaps);
  dirEngine.currentIndex = dirEngine.snapshots.length - 1;
  const dirSvg = dirEngine.exportSvg();
  assert.equal(dirSvg.includes('NaN'), false, 'Directed SVG must not contain NaN');
  assert.ok(dirSvg.includes('<polygon') || dirSvg.includes('<path'), 'Directed SVG must include arrowhead geometry');
});

test('Dijkstra defaults to Paths unchecked (cost-only dict, hidden Spanning Tree, red graph edges, disabled Dest/Path To, and no click-to-path)', () => {
  const AlgoStruct = loadDijkstraRuntime();
  const domain = AlgoStruct.domains.dijkstra;
  const plugin = AlgoStruct.getApp('dijkstra');
  const light = AlgoStruct.core.CORE_THEMES.light;

  assert.equal(plugin.initialViewOpts.showPaths, false);
  const seed = plugin.buildInitial();
  assert.equal(seed.state.paths, false);

  // Pseudocode in cost-only mode uses dict[to] <- cost
  assert.equal(domain.DIJKSTRA_COST_PSEUDOCODE[7].text, 'dict[to] ← cost');
  assert.equal(domain.getPseudocode(false)[7].text, 'dict[to] ← cost');
  assert.equal(domain.getPseudocode(true)[7].text, 'dict[to] ← (cost, from)');

  // Legend omits path-vertex when showPaths is false
  const costLegend = domain.descriptor.getLegendItems({ showPaths: false }, light);
  assert.equal(costLegend.some(i => i.id === 'path-vertex'), false);
  const pathsLegend = domain.descriptor.getLegendItems({ showPaths: true }, light);
  assert.equal(pathsLegend.some(i => i.id === 'path-vertex'), true);

  // Model defaults to paths = false, preserves red treeEdges, and refuses pathTo
  const model = domain.createModel(domain.createEmptyState('sample', 'A', 'E', false));
  const scenes = model.runDijkstra('A');
  const st = plain(model.getState());
  assert.equal(st.paths, false);
  assert.equal(st.treeEdges.length, 4);
  assert.ok(scenes.some(s => s.text.includes('Record dict[B] ← 3.')));
  assert.equal(scenes[scenes.length - 1].text.includes('pathTo'), false);

  const blockedPathScenes = model.runPathTo('E');
  assert.equal(model.getState().lastPath, null);
  assert.equal(blockedPathScenes[0].pathTrace, null);

  // SVG and compiled frame in cost-only mode: no Spanning Tree panel, Dictionary (cost), red tree edges kept on Graph
  const snaps = AlgoStruct.core.TraceRecorder.fromMetaSnapshots(scenes, {
    getState: () => model.getState(),
    defaultStatus: 'update'
  });
  const engine = new AlgoStruct.core.SceneEngine(makeFakeCanvas(), {
    layoutEngine: plugin.layoutEngine,
    sceneCompiler: plugin.sceneCompiler,
    themes: plugin.themes,
    initialViewOpts: { showPseudocode: true, showPaths: false }
  });
  engine.snapshots = engine.resolveAllSnapshots(snaps);
  engine.currentIndex = engine.snapshots.length - 1;

  const svg = engine.exportSvg();
  assert.ok(svg.includes('Dictionary (cost)'));
  assert.equal(svg.includes('Dictionary (cost, parent)'), false);
  assert.equal(svg.includes('Spanning Tree'), false);
  assert.ok(svg.includes('>dict<') && svg.includes('>] ← <') && svg.includes('>cost<'));
  assert.equal(svg.includes('NaN'), false);

  const lastScene = scenes[scenes.length - 1];
  const resolvedCost = domain.DijkstraLayout.resolve(lastScene, { showPseudocode: true, showPaths: false });
  assert.equal(resolvedCost.zones.tree, null);
  const compiledCost = domain.DijkstraSceneCompiler.compile({
    snapA: { meta: lastScene, resolved: resolvedCost },
    snapB: null,
    t: 0,
    theme: light,
    viewOpts: { showPseudocode: true, showPaths: false }
  });
  const redTreeConnectors = compiledCost.backConnectors.filter(c => c.color === light.RED);
  assert.equal(redTreeConnectors.length, 4, 'Red tree edges must remain highlighted in the Graph when Paths is unchecked');
  assert.equal(compiledCost.connectors.filter(c => c.route === 'polyline').length, 0);

  // Stats format adapts to showPaths
  const costStats = plugin.getStats(st, { showPaths: false });
  const dictRowCost = costStats.rows.find(r => r.label === 'dict (cost)');
  assert.ok(dictRowCost && dictRowCost.value.includes('A:0, B:3'));
  assert.equal(costStats.rows.some(r => r.label.startsWith('pathTo(')), false);

  // Minimal DOM harness for toolbar Dest/Path To disabling and click-on-finalized-node guard
  const makeFakeEl = (tag, props = {}, children = []) => {
    const el = {
      tagName: tag.toUpperCase(),
      id: props.id || '',
      children: [],
      className: props.className || '',
      value: props.value !== undefined ? String(props.value) : '',
      checked: Boolean(props.checked),
      disabled: false,
      title: props.title || '',
      textContent: props.textContent || '',
      listeners: {},
      classList: { toggle() {} },
      setAttribute(k, v) {
        this[k] = v;
      },
      appendChild(child) {
        if (child) this.children.push(child);
        return child;
      },
      addEventListener(evt, fn) {
        (this.listeners[evt] ||= []).push(fn);
      },
      dispatch(evt) {
        for (const fn of this.listeners[evt] || []) fn({ target: this });
      }
    };
    for (const c of children) el.appendChild(c);
    return el;
  };
  const findEl = (node, pred) => {
    if (!node || typeof node !== 'object') return null;
    if (pred(node)) return node;
    for (const c of node.children || []) {
      const hit = findEl(c, pred);
      if (hit) return hit;
    }
    return null;
  };
  const fakeDocument = {
    createElement: tag => makeFakeEl(tag),
    createTextNode: text => ({ nodeType: 3, textContent: String(text) })
  };
  const domAlgoStruct = loadDijkstraRuntime({ document: fakeDocument });
  const domPlugin = domAlgoStruct.getApp('dijkstra');
  let domainState = domPlugin.buildInitial().state;
  let viewOpts = { ...domPlugin.initialViewOpts };
  const opCalls = [];
  const fakeEngine = {
    isBusy: () => false,
    runOperation(opSnaps, opts) {
      opCalls.push({ opSnaps, opts });
      if (opts?.nextState) domainState = opts.nextState;
    }
  };
  const tb = domPlugin.createToolbar({
    engine: fakeEngine,
    getState: () => domainState,
    getViewOpts: () => viewOpts,
    setViewOption: patch => {
      viewOpts = { ...viewOpts, ...patch };
    }
  });
  const nodeText = n => n.textContent || (n.children || []).map(c => c.textContent || '').join('');
  const destSelect = findEl(tb.element, n => n.id === 'dijkstra-dest-select');
  const pathToBtn = findEl(tb.element, n => n.tagName === 'BUTTON' && nodeText(n) === 'Path To');
  const pathsCb = findEl(tb.element, n => n.id === 'dijkstra-paths-toggle');

  tb.update({ isBusy: false, canUndo: false, domainState, viewOpts });
  assert.equal(pathsCb.checked, false);
  assert.equal(destSelect.disabled, true);
  assert.equal(pathToBtn.disabled, true);

  // Run Dijkstra with Paths unchecked -> Dest and Path To stay disabled; clicking finalized node does nothing
  const runBtn = findEl(tb.element, n => n.tagName === 'BUTTON' && nodeText(n) === 'Run Dijkstra');
  runBtn.dispatch('click');
  tb.update({ isBusy: false, canUndo: true, domainState, viewOpts });
  assert.equal(domainState.hasRun, true);
  assert.equal(destSelect.disabled, true);
  assert.equal(pathToBtn.disabled, true);

  const callsBeforeClick = opCalls.length;
  domPlugin.onRecordClick({ vertex: 'E', visited: true }, fakeEngine, tb);
  assert.equal(opCalls.length, callsBeforeClick, 'Clicking finalized node must not trigger pathTo when Paths is unchecked');
  assert.equal(domainState.lastPath, null);

  // Enable Paths -> Dest & Path To become enabled and clicking finalized node triggers pathTo
  pathsCb.checked = true;
  pathsCb.dispatch('change');
  tb.update({ isBusy: false, canUndo: true, domainState, viewOpts });
  assert.equal(viewOpts.showPaths, true);
  assert.equal(destSelect.disabled, false);
  assert.equal(pathToBtn.disabled, false);

  domPlugin.onRecordClick({ vertex: 'E', visited: true }, fakeEngine, tb);
  assert.equal(opCalls.length, callsBeforeClick + 1);
  assert.deepEqual(plain(domainState.lastPath), ['A', 'B', 'D', 'E']);

  // Disable Paths again -> clears lastPath and re-disables Dest & Path To
  pathsCb.checked = false;
  pathsCb.dispatch('change');
  tb.update({ isBusy: false, canUndo: true, domainState, viewOpts });
  assert.equal(domainState.lastPath, null);
  assert.equal(destSelect.disabled, true);
  assert.equal(pathToBtn.disabled, true);
});


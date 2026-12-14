import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function loadIsForestRuntime(extraGlobals) {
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
    'shared/js/families/graphTraversalCommon.js',
    'apps/isforest/model.js',
    'apps/isforest/layout.js',
    'apps/isforest/adapter.js',
    'apps/isforest/descriptor.js',
    'apps/isforest/app.js'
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

test('ForestModel verifies forests, handles empty & isolated graphs, and stops early on cycles keeping remaining vertices unprocessed', () => {
  const AlgoStruct = loadIsForestRuntime();
  const domain = AlgoStruct.domains.isforest;

  // 1. Default 3-tree forest (forest3) -> true
  const m1 = domain.createModel(domain.createEmptyState('forest3', 'DFT'));
  const s1 = m1.runCheck();
  const st1 = m1.getState();
  assert.equal(st1.hasRun, true);
  assert.equal(st1.verdict, true);
  assert.deepEqual(plain(st1.unprocessed), []);
  assert.equal(st1.components.length, 3);
  assert.deepEqual(
    plain(st1.components.map(c => ({ v: c.vertices, e: c.edgeCount, t: c.isTree }))),
    [
      { v: ['A', 'B', 'C', 'D'], e: 3, t: true },
      { v: ['E', 'F', 'G'], e: 2, t: true },
      { v: ['H', 'I'], e: 1, t: true }
    ]
  );
  assert.ok(s1.some(sc => sc.subgraph && sc.subgraph.phase === 'vertices'));
  assert.ok(s1.some(sc => sc.subgraph && sc.subgraph.phase === 'edges'));
  assert.ok(s1.some(sc => sc.subgraph && sc.subgraph.checked && sc.subgraph.isTree === true));

  // 2. Mixed preset: C1 tree turns yellow, C2 cycle fails |E| === |V|-1, C3 {H, I} remains green & unprocessed
  const m2 = domain.createModel(domain.createEmptyState('mixed', 'BFT'));
  const s2 = m2.runCheck();
  const st2 = m2.getState();
  assert.equal(st2.verdict, false);
  assert.equal(st2.components.length, 2);
  assert.equal(st2.components[0].isTree, true);
  assert.equal(st2.components[1].isTree, false);
  assert.deepEqual(plain(st2.components[1].vertices), ['E', 'F', 'G']);
  assert.equal(st2.components[1].edgeCount, 3);
  assert.deepEqual(plain(st2.unprocessed), ['H', 'I']);
  const cycleFail = s2[s2.length - 1];
  assert.equal(cycleFail.verdict, false);
  assert.ok(cycleFail.cycleEdges.length >= 1);

  // 3. Remaining presets match expected forest status
  const expectations = [
    ['singleTree', true, 1],
    ['isolated', true, 5],
    ['empty', true, 0],
    ['cycleSingle', false, 1],
    ['slides', false, 1],
    ['disconnected', false, 1]
  ];
  for (const [presetId, expectedVerdict, expectedCompCount] of expectations) {
    const m = domain.createModel(domain.createEmptyState(presetId, 'DFT'));
    m.runCheck();
    const st = m.getState();
    assert.equal(st.verdict, expectedVerdict, `${presetId} verdict`);
    assert.equal(st.components.length, expectedCompCount, `${presetId} components`);
    if (expectedVerdict) {
      assert.deepEqual(plain(st.unprocessed), []);
    }
  }
});

test('ForestModel uses boolean sentinel pseudocode without inner return, visits successors alphabetically, and generates spacious non-crossing random graphs', () => {
  const AlgoStruct = loadIsForestRuntime();
  const domain = AlgoStruct.domains.isforest;

  const dftLines = domain.getPseudocode('DFT').map(l => l.text);
  const bftLines = domain.getPseudocode('BFT').map(l => l.text);
  assert.equal(dftLines[1], 'forest ← true');
  assert.equal(dftLines[3], 'while forest and unprocessed ≠ ∅:');
  assert.equal(dftLines[5], 'comp ← DFT(G, v)');
  assert.equal(bftLines[5], 'comp ← BFT(G, v)');
  assert.equal(dftLines[9], 'forest ← false');
  assert.equal(dftLines[10], 'return forest');
  assert.ok(dftLines.slice(0, -1).every(t => !/\breturn\b/i.test(t)), 'No return allowed inside the loop');
  assert.ok(dftLines.every(t => !/\bstack\b|\bqueue\b/i.test(t)));

  // Verify sentinel trace on cycle graph (mixed: line 8 -> line 9 -> line 3 -> line 10)
  const mixedModel = domain.createModel(domain.createEmptyState('mixed', 'DFT'));
  const mixedScenes = mixedModel.runCheck();
  const tailActiveLines = mixedScenes.slice(-4).map(s => s.activeLine);
  assert.deepEqual(plain(tailActiveLines), [8, 9, 3, 10]);

  // Verify alphabetical successor visit order in BOTH DFT (reverse-alpha stack push) and BFT
  const branchGraph = {
    id: 'branch-test',
    nodes: ['A', 'B', 'C', 'D', 'E', 'F'].map((id, i) => ({ id, x: 0.1 * i, y: 0.1 * i })),
    edges: [
      ['A', 'D'], ['A', 'B'], ['A', 'C'],
      ['B', 'F'], ['B', 'E'],
      ['C', 'E']
    ]
  };
  const dftComp = domain.extractComponent(branchGraph, 'A', 'DFT');
  const bftComp = domain.extractComponent(branchGraph, 'A', 'BFT');
  assert.deepEqual(plain(dftComp.order), ['A', 'B', 'E', 'C', 'F', 'D']);
  assert.deepEqual(plain(dftComp.spanningEdges), [
    ['A', 'B'], ['B', 'E'], ['E', 'C'], ['B', 'F'], ['A', 'D']
  ]);
  assert.deepEqual(plain(bftComp.order), ['A', 'B', 'C', 'D', 'E', 'F']);
  assert.deepEqual(plain(bftComp.spanningEdges), [
    ['A', 'B'], ['A', 'C'], ['A', 'D'], ['B', 'E'], ['B', 'F']
  ]);

  // Verify spanning tree difference on cycleSingle preset
  const cycleGraph = domain.getPreset('cycleSingle');
  const cycDft = domain.extractComponent(cycleGraph, 'A', 'DFT');
  const cycBft = domain.extractComponent(cycleGraph, 'A', 'BFT');
  assert.deepEqual(plain(cycDft.order), ['A', 'B', 'C', 'D', 'E', 'F']);
  assert.deepEqual(plain(cycBft.order), ['A', 'B', 'F', 'C', 'E', 'D']);

  // Geometry helpers to verify random graphs have zero crossings and clean clearance
  const segCross = (a, b, c, d) => {
    const ccw = (p1, p2, p3) => (p3.y - p1.y) * (p2.x - p1.x) - (p2.y - p1.y) * (p3.x - p1.x);
    const d1 = ccw(a, b, c);
    const d2 = ccw(a, b, d);
    const d3 = ccw(c, d, a);
    const d4 = ccw(c, d, b);
    return ((d1 > 1e-6 && d2 < -1e-6) || (d1 < -1e-6 && d2 > 1e-6)) &&
           ((d3 > 1e-6 && d4 < -1e-6) || (d3 < -1e-6 && d4 > 1e-6));
  };
  const ptSegDist = (p, a, b) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    const t = lenSq < 1e-9 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
  };

  let seed = 42;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  let sawTrue = false;
  let sawFalse = false;
  for (let i = 0; i < 30; i++) {
    const model = domain.createModel();
    model.generateRandom(rng);
    model.setMethod(i % 2 === 0 ? 'DFT' : 'BFT');
    const scenes = model.runCheck();
    const st = model.getState();
    const g = domain.getActiveGraph(st);
    const byId = Object.fromEntries(g.nodes.map(n => [n.id, n]));

    // Check pairwise vertex distance
    for (let u = 0; u < g.nodes.length; u++) {
      for (let v = u + 1; v < g.nodes.length; v++) {
        const d = Math.hypot(g.nodes[u].x - g.nodes[v].x, g.nodes[u].y - g.nodes[v].y);
        assert.ok(d >= 0.14, `Vertices ${g.nodes[u].id} & ${g.nodes[v].id} too close: ${d}`);
      }
    }
    // Check edge crossings & edge-to-vertex clearance
    for (let e1 = 0; e1 < g.edges.length; e1++) {
      const [u1, v1] = g.edges[e1];
      for (let e2 = e1 + 1; e2 < g.edges.length; e2++) {
        const [u2, v2] = g.edges[e2];
        if (u1 === u2 || u1 === v2 || v1 === u2 || v1 === v2) continue;
        assert.equal(segCross(byId[u1], byId[v1], byId[u2], byId[v2]), false, 'Random graph edges must not cross');
      }
      for (const n of g.nodes) {
        if (n.id === u1 || n.id === v1) continue;
        const d = ptSegDist(n, byId[u1], byId[v1]);
        assert.ok(d >= 0.075, `Vertex ${n.id} too close to edge ${u1}-${v1}: ${d}`);
      }
    }

    assert.ok(scenes.length >= 4);
    assert.equal(typeof st.verdict, 'boolean');
    if (st.verdict) sawTrue = true;
    else sawFalse = true;
  }
  assert.ok(sawTrue && sawFalse, 'Random generator should produce both forests and graphs with cycles');
});

test('ForestSceneCompiler renders borderless zones, green-to-yellow transition, Set braces, induced subgraph, and SVG export', () => {
  const AlgoStruct = loadIsForestRuntime();
  const domain = AlgoStruct.domains.isforest;
  const layout = domain.ForestLayout;
  const compiler = domain.ForestSceneCompiler;
  const light = AlgoStruct.core.CORE_THEMES.light;
  const dark = AlgoStruct.core.CORE_THEMES.dark;

  assert.equal(layout.CANVAS_W, 1360);
  assert.equal(layout.CANVAS_H, 684);
  assert.equal(layout.FIXED_BOUNDS.maxX, 1360);
  assert.equal(layout.FIXED_BOUNDS.maxY, 684);

  const zonesPseudo = layout.getZones({ showPseudocode: true });
  const zonesNoPseudo = layout.getZones({ showPseudocode: false });
  assert.ok(zonesPseudo.pseudocode && !zonesNoPseudo.pseudocode);
  assert.ok(zonesNoPseudo.unprocessed.h > zonesPseudo.unprocessed.h);
  assert.ok(zonesNoPseudo.components.h > zonesPseudo.components.h);

  const model = domain.createModel(domain.createEmptyState('mixed', 'DFT'));
  const scenes = model.runCheck();

  // Initial state: all vertices green NODE_VAL_BG, borderless overlays
  const initFrame = compiler.compile({
    snapA: { meta: scenes[0], resolved: layout.resolve(scenes[0], { showPseudocode: true }) },
    snapB: null,
    t: 0,
    theme: light,
    viewOpts: { showPseudocode: true }
  });
  for (const id of ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I']) {
    assert.equal(initFrame.records.find(r => r.id === `graph-node-${id}`).fill, light.NODE_VAL_BG);
  }
  assert.equal(initFrame.overlays.filter(o => o.kind === 'strokeRect').length, 0);
  for (const ov of initFrame.overlays.filter(o => o.kind === 'fillRect')) {
    assert.ok(!ov.stroke && !ov.lineWidth, 'fillRect overlays must stay borderless');
  }
  // Ensure Set braces and no Stack/Queue zone labels appear
  const labelsInit = initFrame.overlays.filter(o => o.kind === 'textLabel').map(o => o.text);
  assert.ok(labelsInit.includes('{') && labelsInit.includes('}'));
  assert.ok(labelsInit.includes('Unprocessed (Set)'));
  assert.ok(!labelsInit.some(t => /Stack|Queue/i.test(t)));

  // Mid-wave single-step DFT component extraction: base green + overlay yellow
  const extractIdx = scenes.findIndex(s => s.newlyVisited && s.newlyVisited.length > 0);
  assert.ok(extractIdx > 0);
  const morphFrame = compiler.compile({
    snapA: { meta: scenes[extractIdx - 1], resolved: layout.resolve(scenes[extractIdx - 1], { showPseudocode: true }) },
    snapB: { meta: scenes[extractIdx], resolved: layout.resolve(scenes[extractIdx], { showPseudocode: true }) },
    t: 0.45,
    theme: light,
    viewOpts: { showPseudocode: true }
  });
  assert.ok(morphFrame.records.find(r => r.id === 'graph-node-base-A' && r.fill === light.NODE_VAL_BG));
  assert.equal(morphFrame.records.find(r => r.id === 'graph-node-A').fill, light.GRAPH_VISITED_BG);
  assert.equal(morphFrame.records.find(r => r.id === 'graph-node-H').fill, light.NODE_VAL_BG);

  // Final cycle frame in dark theme: A-G yellow, H-I still green, subgraph shows cycle detected
  const finalScene = scenes[scenes.length - 1];
  const finalDark = compiler.compile({
    snapA: { meta: finalScene, resolved: layout.resolve(finalScene, { showPseudocode: true }) },
    snapB: null,
    t: 0,
    theme: dark,
    viewOpts: { showPseudocode: true }
  });
  for (const id of ['A', 'B', 'C', 'D', 'E', 'F', 'G']) {
    assert.equal(finalDark.records.find(r => r.id === `graph-node-${id}`).fill, dark.GRAPH_VISITED_BG);
  }
  for (const id of ['H', 'I']) {
    assert.equal(finalDark.records.find(r => r.id === `graph-node-${id}`).fill, dark.NODE_VAL_BG);
  }
  const darkLabels = finalDark.overlays.filter(o => o.kind === 'textLabel').map(o => o.text);
  assert.ok(darkLabels.includes('sub = subgraph(G, C2)'));
  assert.ok(darkLabels.includes('|sub.V|'));
  assert.ok(darkLabels.includes('|sub.E|'));
  assert.ok(darkLabels.includes('|sub.V| − 1'));
  assert.ok(darkLabels.some(t => t.includes('Cycle detected')));
  assert.ok(finalDark.backConnectors.some(c => c.color === dark.DELETE));

  // SceneEngine SVG export (showPseudocode true & false, plus empty graph)
  const plugin = AlgoStruct.getApp('isforest');
  const engine = new AlgoStruct.core.SceneEngine(makeFakeCanvas(), {
    layoutEngine: plugin.layoutEngine,
    sceneCompiler: plugin.sceneCompiler,
    theme: light,
    viewOpts: { showPseudocode: true }
  });
  const snaps = AlgoStruct.families.graphTraversal.createTraversalSnapshots(scenes, model.getState());
  engine.snapshots = engine.resolveAllSnapshots(snaps);
  engine.currentIndex = engine.snapshots.length - 1;

  const svg1 = engine.exportSvg();
  assert.ok(svg1.includes('<svg ') && svg1.includes('</svg>'));
  assert.ok(svg1.includes('Forest Check Pseudocode'));
  assert.ok(svg1.includes('Unprocessed (Set)'));
  assert.ok(svg1.includes('Components &amp; Verdict'));
  assert.ok(svg1.includes('Component Subgraph'));
  assert.equal(svg1.includes('NaN'), false);

  engine.viewOpts = { showPseudocode: false };
  engine.snapshots = engine.resolveAllSnapshots(snaps);
  const svg2 = engine.exportSvg();
  assert.equal(svg2.includes('Forest Check Pseudocode'), false);
  assert.equal(svg2.includes('NaN'), false);

  const emptyModel = domain.createModel(domain.createEmptyState('empty', 'DFT'));
  const emptyScenes = emptyModel.runCheck();
  const emptySnaps = AlgoStruct.families.graphTraversal.createTraversalSnapshots(emptyScenes, emptyModel.getState());
  engine.viewOpts = { showPseudocode: true };
  engine.snapshots = engine.resolveAllSnapshots(emptySnaps);
  engine.currentIndex = engine.snapshots.length - 1;
  const svgEmpty = engine.exportSvg();
  assert.ok(svgEmpty.includes('Empty graph'));
  assert.equal(svgEmpty.includes('NaN'), false);
});

test('IsForest toolbar handles presets, method switching, Check Forest, vertex clicks, Reset, and getStats', () => {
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

  const AlgoStruct = loadIsForestRuntime({ document: fakeDocument });
  const plugin = AlgoStruct.getApp('isforest');
  let domainState = plugin.buildInitial().state;
  const viewOpts = { ...plugin.initialViewOpts };
  const fakeEngine = {
    isBusy: () => false,
    runOperation(_snaps, opts) {
      if (opts?.nextState) domainState = opts.nextState;
    }
  };
  const tb = plugin.createToolbar({
    engine: fakeEngine,
    getState: () => domainState,
    getViewOpts: () => viewOpts,
    setViewOption: () => {}
  });
  const nodeText = n => n.textContent || (n.children || []).map(c => c.textContent || '').join('');
  const presetSelect = findEl(tb.element, n => n.id === 'isforest-preset-select');
  const methodSelect = findEl(tb.element, n => n.id === 'isforest-method-select');
  const checkBtn = findEl(tb.element, n => n.tagName === 'BUTTON' && nodeText(n) === 'Check Forest');
  const resetBtn = findEl(tb.element, n => n.tagName === 'BUTTON' && nodeText(n) === 'Reset');

  tb.update({ isBusy: false, canUndo: false, domainState, viewOpts });
  assert.equal(resetBtn.disabled, true);

  // Switch method to BFT
  methodSelect.value = 'BFT';
  methodSelect.dispatch('change');
  assert.equal(domainState.method, 'BFT');

  // Switch to mixed preset and click vertex H so C1 starts from {H, I} (tree), then A (tree), then E (cycle)
  presetSelect.value = 'mixed';
  presetSelect.dispatch('change');
  plugin.onRecordClick({ vertex: 'H', visited: false }, fakeEngine, tb);
  tb.update({ isBusy: false, canUndo: true, domainState, viewOpts });
  assert.equal(domainState.hasRun, true);
  assert.equal(domainState.verdict, false);
  assert.deepEqual(plain(domainState.components[0].vertices), ['H', 'I']);
  assert.equal(resetBtn.disabled, false);

  const stats = plugin.getStats(domainState);
  assert.equal(stats.rows.find(r => r.label === 'Method').value, 'BFT');
  assert.equal(stats.rows.find(r => r.label === 'unprocessed (Set)').value, '∅');
  assert.ok(stats.rows.find(r => r.label === 'isForest').value.startsWith('false'));

  // Reset restores all vertices to unprocessed
  resetBtn.dispatch('click');
  tb.update({ isBusy: false, canUndo: true, domainState, viewOpts });
  assert.equal(domainState.hasRun, false);
  assert.equal(resetBtn.disabled, true);
  assert.equal(domainState.unprocessed.length, 9);

  // Check Forest button runs cleanly
  checkBtn.dispatch('click');
  assert.equal(domainState.hasRun, true);
  assert.equal(domainState.verdict, false);
});

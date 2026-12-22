import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function loadPrimRuntime(extraGlobals) {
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
    'apps/prim/model.js',
    'apps/prim/layout.js',
    'apps/prim/adapter.js',
    'apps/prim/descriptor.js',
    'apps/prim/app.js'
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

test('Prim computes MST on sample preset with min-PQ, spanningTree dictionary, cycle skips, and pathTo', () => {
  const AlgoStruct = loadPrimRuntime();
  const domain = AlgoStruct.domains.prim;
  const model = domain.createModel(domain.createEmptyState('sample', 'A', 'E'));

  const scenes = model.runPrim('A');
  const st = plain(model.getState());

  assert.equal(st.hasRun, true);
  assert.deepEqual(st.inTree, ['A', 'B', 'D', 'C', 'E']);
  assert.deepEqual(st.edgeWeights, { A: 0, B: 3, D: 2, C: 4, E: 4 });
  assert.deepEqual(st.parents, { A: null, B: 'A', D: 'B', C: 'B', E: 'D' });
  assert.equal(st.totalWeight, 13);
  assert.equal(st.treeEdges.length, 4);

  // Init enqueues (null, A, 0) while inTree and spanningTree dictionary are still empty
  const initEnqueue = scenes.find(
    s => s.pqAction === 'add' && s.pq.length === 1 && s.pq[0].from === null && s.pq[0].to === 'A' && s.pq[0].weight === 0
  );
  assert.ok(initEnqueue, 'Should enqueue (null, A, 0) during initialization');
  assert.deepEqual(plain(initEnqueue.inTree), []);
  assert.deepEqual(plain(initEnqueue.dictOrder), []);

  // Pseudocode structure matches Prim algorithm
  assert.equal(domain.PRIM_PSEUDOCODE[5].text, 'if to ∉ inTree:');
  assert.equal(domain.PRIM_PSEUDOCODE[7].text, 'tree[to] ← (from, w)');
  assert.equal(domain.PRIM_PSEUDOCODE[9].text, 'pq.enqueue((to, v, w))');

  // Cycle edges rejected lazily once destination vertex already joined inTree
  const rejectedScenes = scenes.filter(s => s.alreadyVisited && s.currentExt);
  const rejected = rejectedScenes.map(s => `${s.currentExt.from}-${s.currentExt.to}(${s.currentExt.weight})`);
  assert.deepEqual(plain(rejected), ['D-C(5)', 'C-E(6)', 'A-D(7)']);
  assert.ok(rejectedScenes.every(s => s.text.includes('∉ inTree: false')));

  // Bubble-up sort happens when lighter crossing edge enters PQ
  assert.ok(scenes.some(s => s.pqAction === 'sort' && s.sortingItemId));

  // Tree pathTo(E) yields A -> B -> D -> E with edge sum 9
  const pathScenes = model.runPathTo('E');
  const stAfter = plain(model.getState());
  assert.deepEqual(stAfter.lastPath, ['A', 'B', 'D', 'E']);
  assert.equal(stAfter.lastPathCost, 9);
  assert.equal(pathScenes[pathScenes.length - 1].pathTrace.complete, true);
  assert.equal(pathScenes[pathScenes.length - 1].pathTrace.dictJumps.length, 3);
});

test('Prim supports disconnected partial component reporting and deterministic random graph generation', () => {
  const AlgoStruct = loadPrimRuntime();
  const domain = AlgoStruct.domains.prim;

  const discModel = domain.createModel(domain.createEmptyState('disconnected', 'A', 'Y'));
  const discScenes = discModel.runPrim('A');
  const discSt = plain(discModel.getState());
  assert.deepEqual(discSt.inTree.slice().sort(), ['A', 'B', 'C', 'D']);
  assert.equal(discSt.totalWeight, 6);
  assert.ok(discScenes[discScenes.length - 1].text.includes('3 unreachable'));

  const unreach = discModel.runPathTo('Y');
  assert.equal(unreach[0].pathTrace.notReachable, true);
  assert.equal(discModel.getState().lastPath, null);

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
  randModel.runPrim(randSt.source);
  assert.equal(randModel.getState().inTree.length, randSt.customGraph.nodes.length);
  assert.equal(randModel.getState().treeEdges.length, randSt.customGraph.nodes.length - 1);
});

test('Prim presets maintain fixed bounds, reclaim pseudocode space, and export clean SVG without NaN', () => {
  const AlgoStruct = loadPrimRuntime();
  const domain = AlgoStruct.domains.prim;
  const layout = domain.PrimLayout;
  const compiler = domain.PrimSceneCompiler;
  const plugin = AlgoStruct.getApp('prim');
  const light = AlgoStruct.core.CORE_THEMES.light;

  const zonesWithPseudo = layout.getZones({ showPseudocode: true });
  const zonesNoPseudo = layout.getZones({ showPseudocode: false });
  assert.ok(zonesWithPseudo.pseudocode !== null);
  assert.equal(zonesNoPseudo.pseudocode, null);
  assert.ok(zonesNoPseudo.pq.h > zonesWithPseudo.pq.h);
  assert.ok(zonesNoPseudo.order.w > zonesWithPseudo.order.w);

  for (const preset of domain.PRIM_PRESETS) {
    const model = domain.createModel(domain.createEmptyState(preset.id));
    const scenes = model.runPrim(preset.defaultSource);
    assert.ok(scenes.length >= 3);
    const last = scenes[scenes.length - 1];
    const resolved = layout.resolve(last, { showPseudocode: true });
    assert.deepEqual(plain(resolved.bounds), plain(layout.FIXED_BOUNDS));
    const compiled = compiler.compile({
      snapA: { meta: last, resolved },
      snapB: null,
      t: 0,
      theme: light,
      viewOpts: { showPseudocode: true }
    });
    assert.ok(compiled.records.length >= preset.nodes.length);
  }

  const model = domain.createModel(domain.createEmptyState('network', 'A', 'G'));
  const scenes = model.runPrim('A');
  const snaps = AlgoStruct.core.TraceRecorder.fromMetaSnapshots(scenes, {
    getState: () => model.getState(),
    defaultStatus: 'update'
  });
  const engine = new AlgoStruct.core.SceneEngine(makeFakeCanvas(), {
    layoutEngine: plugin.layoutEngine,
    sceneCompiler: plugin.sceneCompiler,
    themes: plugin.themes,
    initialViewOpts: { showPseudocode: true }
  });
  engine.snapshots = engine.resolveAllSnapshots(snaps);
  engine.currentIndex = engine.snapshots.length - 1;

  const svg1 = engine.exportSvg();
  assert.ok(svg1.includes('<svg ') && svg1.includes('</svg>'));
  assert.ok(svg1.includes('Prim Pseudocode'));
  assert.ok(svg1.includes('Priority Queue'));
  assert.ok(svg1.includes('Spanning Tree'));
  assert.ok(svg1.includes('Dictionary (spanningTree)'));
  assert.equal(svg1.includes('NaN'), false);

  engine.viewOpts = { showPseudocode: false };
  engine.snapshots = engine.resolveAllSnapshots(snaps);
  const svg2 = engine.exportSvg();
  assert.equal(svg2.includes('Prim Pseudocode'), false);
  assert.equal(svg2.includes('NaN'), false);
});

test('Prim progressively changes vertex color from NODE_VAL_BG to GRAPH_VISITED_BG, highlights MST/cycle edges, and wires pathTo arrows', () => {
  const AlgoStruct = loadPrimRuntime();
  const domain = AlgoStruct.domains.prim;
  const layout = domain.PrimLayout;
  const compiler = domain.PrimSceneCompiler;
  const light = AlgoStruct.core.CORE_THEMES.light;
  const dark = AlgoStruct.core.CORE_THEMES.dark;
  const zones = layout.getZones({ showPseudocode: true });

  assert.equal(domain.descriptor.drawerTitle, 'Inspector');
  for (const item of domain.descriptor.getLegendItems({}, light)) {
    assert.ok(['dot', 'line', 'dashedLine', 'colorBox'].includes(item.swatchKind));
    assert.ok(light[item.colorKey] && dark[item.colorKey]);
  }

  const model = domain.createModel(domain.createEmptyState('sample', 'A', 'E'));
  const scenes = model.runPrim('A');

  // Initial state: all vertices are unvisited green (NODE_VAL_BG)
  const firstScene = scenes[0];
  const initCompiled = compiler.compile({
    snapA: { meta: firstScene, resolved: layout.resolve(firstScene, { showPseudocode: true }) },
    snapB: null,
    t: 0,
    theme: light,
    viewOpts: { showPseudocode: true }
  });
  for (const id of ['A', 'B', 'C', 'D', 'E']) {
    assert.equal(initCompiled.records.find(r => r.id === `graph-node-${id}`).fill, light.NODE_VAL_BG);
  }

  // Mid-transition when B joins inTree: cross-fade base record (NODE_VAL_BG) + overlay (GRAPH_VISITED_BG) + circleFlash
  const addBIdx = scenes.findIndex(s => s.newInTree === 'B');
  assert.ok(addBIdx > 0);
  const morphB = compiler.compile({
    snapA: { meta: scenes[addBIdx - 1], resolved: layout.resolve(scenes[addBIdx - 1], { showPseudocode: true }) },
    snapB: { meta: scenes[addBIdx], resolved: layout.resolve(scenes[addBIdx], { showPseudocode: true }) },
    t: 0.5,
    theme: light,
    viewOpts: { showPseudocode: true }
  });
  const baseB = morphB.records.find(r => r.id === 'graph-node-base-B');
  const nodeB = morphB.records.find(r => r.id === 'graph-node-B');
  const nodeE = morphB.records.find(r => r.id === 'graph-node-E');
  assert.ok(baseB && baseB.fill === light.NODE_VAL_BG, 'Base circle must preserve unvisited color during fade');
  assert.equal(nodeB.fill, light.GRAPH_VISITED_BG, 'Added vertex transitions to visited yellow color');
  assert.equal(nodeE.fill, light.NODE_VAL_BG, 'Remaining vertex stays unvisited green');
  assert.ok(morphB.overlays.some(o => o.kind === 'circleFlash'));

  // Mid-interpolation dequeue uses quadArc in topConnectors
  const popBIdx = scenes.findIndex(s => s.pqAction === 'pop' && s.currentExt?.to === 'B');
  assert.ok(popBIdx > 0);
  const popFrame = compiler.compile({
    snapA: { meta: scenes[popBIdx - 1], resolved: layout.resolve(scenes[popBIdx - 1], { showPseudocode: true }) },
    snapB: { meta: scenes[popBIdx], resolved: layout.resolve(scenes[popBIdx], { showPseudocode: true }) },
    t: 0.45,
    theme: light,
    viewOpts: { showPseudocode: true }
  });
  const topArc = popFrame.topConnectors.find(c => c.route === 'quadArc');
  assert.ok(topArc && topArc.color === light.HANDLE_ARROW);

  // Rejected cycle edge renders dashed DELETE connector
  const rejScene = scenes.find(s => s.alreadyVisited && s.activeEdge);
  assert.ok(rejScene);
  const rejFrame = compiler.compile({
    snapA: { meta: rejScene, resolved: layout.resolve(rejScene, { showPseudocode: true }) },
    snapB: null,
    t: 0,
    theme: light,
    viewOpts: { showPseudocode: true }
  });
  assert.ok(rejFrame.backConnectors.some(c => c.dashed === true && c.color === light.DELETE));

  // Final MST frame turns all 5 vertices yellow and highlights 4 RED tree edges
  const finalScene = scenes[scenes.length - 1];
  const finalFrame = compiler.compile({
    snapA: { meta: finalScene, resolved: layout.resolve(finalScene, { showPseudocode: true }) },
    snapB: null,
    t: 0,
    theme: dark,
    viewOpts: { showPseudocode: true }
  });
  for (const id of ['A', 'B', 'C', 'D', 'E']) {
    assert.equal(finalFrame.records.find(r => r.id === `graph-node-${id}`).fill, dark.GRAPH_VISITED_BG);
  }
  const redGraphEdges = finalFrame.backConnectors.filter(
    c =>
      c.color === dark.RED &&
      c.x1 >= zones.graph.x &&
      c.x1 <= zones.graph.x + zones.graph.w &&
      c.y1 >= zones.graph.y &&
      c.y1 <= zones.graph.y + zones.graph.h
  );
  assert.equal(redGraphEdges.length, 4);
  assert.equal(finalFrame.backConnectors.filter(c => c.color === dark.RED).length, 8);

  // pathTo(E) emits right-side dictionary jump arrows and tree arcs in blue
  const pathScenes = model.runPathTo('E');
  const finalPath = pathScenes[pathScenes.length - 1];
  const compiledPath = compiler.compile({
    snapA: { meta: finalPath, resolved: layout.resolve(finalPath, { showPseudocode: true }) },
    snapB: null,
    t: 0,
    theme: light,
    viewOpts: { showPseudocode: true }
  });
  const dictPolys = compiledPath.connectors.filter(c => c.route === 'polyline');
  assert.equal(dictPolys.length, 3);
  assert.ok(dictPolys.every(p => p.color === light.PTR_BLUE));
  assert.equal(compiledPath.connectors.filter(c => c.route === 'quadArc').length, 3);

  const pathBannerY = zones.order.y + zones.order.h + 15;
  const pathArrows = compiledPath.topConnectors.filter(c => c.inlineArrow && Math.abs(c.y1 - pathBannerY) < 0.01);
  assert.equal(pathArrows.length, 3);
});

test('Prim toolbar enables Dest/Path To/Reset after Run Prim and supports vertex click interactions', () => {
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
  const domAlgoStruct = loadPrimRuntime({ document: fakeDocument });
  const domPlugin = domAlgoStruct.getApp('prim');
  let domainState = domPlugin.buildInitial().state;
  const viewOpts = { ...domPlugin.initialViewOpts };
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
    setViewOption: () => {}
  });
  const nodeText = n => n.textContent || (n.children || []).map(c => c.textContent || '').join('');
  const destSelect = findEl(tb.element, n => n.id === 'prim-dest-select');
  const pathToBtn = findEl(tb.element, n => n.tagName === 'BUTTON' && nodeText(n) === 'Path To');
  const resetBtn = findEl(tb.element, n => n.tagName === 'BUTTON' && nodeText(n) === 'Reset');
  const runBtn = findEl(tb.element, n => n.tagName === 'BUTTON' && nodeText(n) === 'Run Prim');

  tb.update({ isBusy: false, canUndo: false, domainState, viewOpts });
  assert.equal(destSelect.disabled, true);
  assert.equal(pathToBtn.disabled, true);
  assert.equal(resetBtn.disabled, true);

  // Clicking vertex before Run Prim changes source
  domPlugin.onRecordClick({ vertex: 'C', visited: false }, fakeEngine, tb);
  assert.equal(domainState.source, 'C');

  // Reset source to A and run Prim
  domPlugin.onRecordClick({ vertex: 'A', visited: false }, fakeEngine, tb);
  runBtn.dispatch('click');
  tb.update({ isBusy: false, canUndo: true, domainState, viewOpts });
  assert.equal(domainState.hasRun, true);
  assert.equal(domainState.totalWeight, 13);
  assert.equal(destSelect.disabled, false);
  assert.equal(pathToBtn.disabled, false);
  assert.equal(resetBtn.disabled, false);

  // Clicking visited vertex triggers pathTo
  domPlugin.onRecordClick({ vertex: 'E', visited: true }, fakeEngine, tb);
  assert.deepEqual(plain(domainState.lastPath), ['A', 'B', 'D', 'E']);

  // Clicking background clears path
  domPlugin.onBackgroundClick(fakeEngine, tb);
  assert.equal(domainState.lastPath, null);

  // Stats expose MST weight & spanningTree dictionary
  const stats = domPlugin.getStats(domainState);
  assert.equal(stats.rows.find(r => r.label === 'MST weight').value, '13');
  assert.ok(stats.rows.find(r => r.label === 'spanningTree').value.includes('E:(D,4)'));

  // Reset clears MST
  resetBtn.dispatch('click');
  tb.update({ isBusy: false, canUndo: true, domainState, viewOpts });
  assert.equal(domainState.hasRun, false);
  assert.equal(destSelect.disabled, true);
  assert.equal(pathToBtn.disabled, true);
});

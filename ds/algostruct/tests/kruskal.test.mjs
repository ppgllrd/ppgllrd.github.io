import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function loadKruskalRuntime(extraGlobals) {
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
    'apps/kruskal/model.js',
    'apps/kruskal/layout.js',
    'apps/kruskal/adapter.js',
    'apps/kruskal/descriptor.js',
    'apps/kruskal/app.js'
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

function countConnectedComponents(verts, edges) {
  const adj = Object.create(null);
  for (const v of verts) adj[v] = [];
  for (const e of edges) {
    adj[e.u].push(e.v);
    adj[e.v].push(e.u);
  }
  const seen = new Set();
  let comps = 0;
  for (const v of verts) {
    if (seen.has(v)) continue;
    comps++;
    const q = [v];
    seen.add(v);
    while (q.length) {
      const cur = q.shift();
      for (const nxt of adj[cur]) {
        if (!seen.has(nxt)) {
          seen.add(nxt);
          q.push(nxt);
        }
      }
    }
  }
  return comps;
}

test('KruskalModel computes exact MST/MSF across presets in size and alpha union modes', () => {
  const AlgoStruct = loadKruskalRuntime();
  const domain = AlgoStruct.domains.kruskal;

  // Expected total MST/MSF weights and final component counts
  const expectations = [
    ['sample', 13, 4, 1],
    ['network', 34, 6, 1],
    ['dense', 11, 6, 1],
    ['sparse', 10, 6, 1],
    ['disconnected', 11, 5, 2]
  ];

  for (const mode of ['size', 'alpha']) {
    for (const [presetId, expectedWeight, expectedEdges, expectedComps] of expectations) {
      const model = domain.createModel(domain.createEmptyState(presetId, mode));
      const scenes = model.runKruskal();
      const st = model.getState();

      assert.equal(st.hasRun, true);
      assert.equal(st.totalWeight, expectedWeight, `${presetId} (${mode}) weight`);
      assert.equal(st.mstEdges.length, expectedEdges, `${presetId} (${mode}) edge count`);
      assert.equal(st.componentCount, expectedComps, `${presetId} (${mode}) components`);
      assert.equal(st.isForestResult, expectedComps > 1);
      assert.equal(
        countConnectedComponents(st.vertices, st.mstEdges),
        expectedComps,
        `${presetId} (${mode}) MST/MSF must preserve connectivity`
      );
      assert.ok(scenes.length > 5);
    }
  }

  // Pseudocode has no inner return statements
  const lines = domain.KRUSKAL_PSEUDOCODE.map(l => l.text);
  assert.ok(lines.slice(0, -1).every(t => !/\breturn\b/i.test(t)));
  assert.equal(lines[lines.length - 1], 'return mst');

  // Random graphs produce valid MST or MSF in both connected and disconnected cases
  let seed = 2026;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  let sawConnected = false;
  let sawDisconnected = false;
  for (let i = 0; i < 24; i++) {
    const m = domain.createModel();
    m.generateRandom(rng);
    m.setUnionMode(i % 2 === 0 ? 'size' : 'alpha');
    m.runKruskal();
    const st = m.getState();
    const g = st.customGraph;
    const origComps = countConnectedComponents(st.vertices, g.edges);
    assert.equal(st.componentCount, origComps);
    assert.equal(st.mstEdges.length, st.vertices.length - origComps);
    assert.equal(st.isForestResult, origComps > 1);
    if (origComps === 1) sawConnected = true;
    else sawDisconnected = true;
  }
  assert.ok(sawConnected && sawDisconnected);
});

test('KruskalSceneCompiler renders borderless zones, light/dark themes, pseudocode toggle, and clean SVG export', () => {
  const AlgoStruct = loadKruskalRuntime();
  const domain = AlgoStruct.domains.kruskal;
  const layout = domain.KruskalLayout;
  const compiler = domain.KruskalSceneCompiler;
  const light = AlgoStruct.core.CORE_THEMES.light;
  const dark = AlgoStruct.core.CORE_THEMES.dark;

  assert.equal(layout.CANVAS_W, 1360);
  assert.equal(layout.CANVAS_H, 684);
  const z1 = layout.getZones({ showPseudocode: true });
  const z2 = layout.getZones({ showPseudocode: false });
  assert.ok(z1.pseudocode && !z2.pseudocode);
  assert.ok(z2.pq.h > z1.pq.h);

  const model = domain.createModel(domain.createEmptyState('sample', 'size'));
  const scenes = model.runKruskal();

  const initFrame = compiler.compile({
    snapA: { meta: scenes[0], resolved: layout.resolve(scenes[0], { showPseudocode: true }) },
    snapB: null,
    t: 0,
    theme: light,
    viewOpts: { showPseudocode: true }
  });
  for (const id of ['A', 'B', 'C', 'D', 'E']) {
    assert.equal(initFrame.records.find(r => r.id === `graph-node-${id}`).fill, light.NODE_VAL_BG);
  }
  assert.equal(initFrame.overlays.filter(o => o.kind === 'strokeRect').length, 0);
  for (const ov of initFrame.overlays.filter(o => o.kind === 'fillRect')) {
    assert.ok(!ov.stroke && !ov.lineWidth);
  }

  const finalScene = scenes[scenes.length - 1];
  const finalDark = compiler.compile({
    snapA: { meta: finalScene, resolved: layout.resolve(finalScene, { showPseudocode: true }) },
    snapB: null,
    t: 0,
    theme: dark,
    viewOpts: { showPseudocode: true }
  });
  assert.equal(finalDark.records.find(r => r.id === 'graph-node-A').fill, dark.GRAPH_VISITED_BG);
  assert.ok(finalDark.backConnectors.some(c => c.color === dark.RED));

  const plugin = AlgoStruct.getApp('kruskal');
  const engine = new AlgoStruct.core.SceneEngine(makeFakeCanvas(), {
    layoutEngine: plugin.layoutEngine,
    sceneCompiler: plugin.sceneCompiler,
    theme: light,
    viewOpts: { showPseudocode: true }
  });
  const snaps = AlgoStruct.families.graphTraversal.createTraversalSnapshots(scenes, model.getState());
  engine.snapshots = engine.resolveAllSnapshots(snaps);
  engine.currentSnapshotIndex = engine.snapshots.length - 1;

  const svg = engine.exportSvg();
  assert.ok(svg.includes('Kruskal MST Pseudocode'));
  assert.ok(svg.includes('Priority Queue'));
  assert.ok(svg.includes('Disjoint Sets'));
  assert.ok(svg.includes('Dictionary (parent)'));
  assert.ok(svg.includes('MST Complete'));
  assert.equal(svg.includes('NaN'), false);

  const discModel = domain.createModel(domain.createEmptyState('disconnected', 'size'));
  const discScenes = discModel.runKruskal();
  engine.snapshots = engine.resolveAllSnapshots(
    AlgoStruct.families.graphTraversal.createTraversalSnapshots(discScenes, discModel.getState())
  );
  engine.currentSnapshotIndex = engine.snapshots.length - 1;
  const svgMsf = engine.exportSvg();
  assert.ok(svgMsf.includes('MSF Complete'));
  assert.equal(svgMsf.includes('NaN'), false);
});

test('Kruskal toolbar supports Graph, Random, Union, Run Kruskal, Reset, and getStats', () => {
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

  const AlgoStruct = loadKruskalRuntime({ document: fakeDocument });
  const plugin = AlgoStruct.getApp('kruskal');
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
  const presetSelect = findEl(tb.element, n => n.id === 'kruskal-preset-select');
  const unionSelect = findEl(tb.element, n => n.id === 'kruskal-union-select');
  const runBtn = findEl(tb.element, n => n.tagName === 'BUTTON' && nodeText(n) === 'Run Kruskal');
  const resetBtn = findEl(tb.element, n => n.tagName === 'BUTTON' && nodeText(n) === 'Reset');

  tb.update({ isBusy: false, canUndo: false, domainState, viewOpts });
  assert.equal(resetBtn.disabled, true);

  unionSelect.value = 'alpha';
  unionSelect.dispatch('change');
  assert.equal(domainState.unionMode, 'alpha');

  runBtn.dispatch('click');
  tb.update({ isBusy: false, canUndo: true, domainState, viewOpts });
  assert.equal(domainState.hasRun, true);
  assert.equal(domainState.totalWeight, 13);
  assert.equal(resetBtn.disabled, false);

  presetSelect.value = 'disconnected';
  presetSelect.dispatch('change');
  tb.update({ isBusy: false, canUndo: true, domainState, viewOpts });
  assert.equal(domainState.hasRun, false);

  runBtn.dispatch('click');
  tb.update({ isBusy: false, canUndo: true, domainState, viewOpts });
  assert.equal(domainState.isForestResult, true);

  const stats = plugin.getStats(domainState);
  assert.equal(stats.rows.find(r => r.label === 'Union mode').value, 'Alphabetical');
  assert.equal(stats.rows.find(r => r.label === 'MST weight').value, '11');

  resetBtn.dispatch('click');
  tb.update({ isBusy: false, canUndo: true, domainState, viewOpts });
  assert.equal(domainState.hasRun, false);
  assert.equal(resetBtn.disabled, true);
});

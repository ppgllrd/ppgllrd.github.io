import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function loadBiColorRuntime(extraGlobals) {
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
    'apps/bicolor/model.js',
    'apps/bicolor/layout.js',
    'apps/bicolor/adapter.js',
    'apps/bicolor/descriptor.js',
    'apps/bicolor/app.js'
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

test('BiColorModel verifies bipartite and non-bipartite presets in both DFT and BFT using (parent -> v, color) triples', () => {
  const AlgoStruct = loadBiColorRuntime();
  const domain = AlgoStruct.domains.bicolor;

  const expectations = [
    ['bipartiteSample', true],
    ['oddCycleC5', false],
    ['bipartiteK33', true],
    ['tree7', true],
    ['slides', false],
    ['grid4x4', true],
    ['k5', false]
  ];

  for (const method of ['DFT', 'BFT']) {
    for (const [presetId, expected] of expectations) {
      const model = domain.createModel(domain.createEmptyState(presetId, 'A', method));
      const scenes = model.runCheck();
      const st = model.getState();
      assert.equal(st.verdict, expected, `${presetId} (${method}) verdict`);

      const graph = domain.getPreset(presetId);
      if (expected) {
        assert.equal(Object.keys(st.colorOf).length, graph.nodes.length);
        for (const [u, v] of graph.edges) {
          assert.notEqual(st.colorOf[u], st.colorOf[v], `${presetId} edge ${u}-${v} must have opposite colors`);
        }
      } else {
        assert.ok(st.conflict && st.conflict.edge, `${presetId} (${method}) must record conflict edge`);
        assert.notEqual(st.conflict.actual, st.conflict.expected);
        const lastActive = scenes.slice(-3).map(s => s.activeLine);
        assert.deepEqual(plain(lastActive), [10, 3, 11]);
      }

      // Initial triple uses (null -> source, Red)
      const initPush = scenes[2];
      assert.deepEqual(plain(initPush.container), [{ from: null, to: 'A', color: 'Red' }]);
    }
  }
});

test('BiColorModel avoids immediate parent backtracking, visits successors alphabetically, and uses sentinel pseudocode', () => {
  const AlgoStruct = loadBiColorRuntime();
  const domain = AlgoStruct.domains.bicolor;

  for (const method of ['DFT', 'BFT']) {
    const lines = domain.getPseudocode(method).map(l => l.text);
    assert.ok(lines.slice(0, -1).every(t => !/\breturn\b/i.test(t)), 'No inner return allowed');
    assert.equal(lines[1], 'colorOf ← ∅; biColored ← true');
    assert.equal(lines[10], 'biColored ← false');
    assert.equal(lines[11], 'return biColored');
  }

  // On oddCycleC5 (A-B-C-D-E-A), DFT visits A(Red)->B(Blue)->C(Red)->D(Blue)->E(Red)->A(Blue != Red!)
  const dftC5 = domain.createModel(domain.createEmptyState('oddCycleC5', 'A', 'DFT'));
  const dftScenes = dftC5.runCheck();
  const dftOrder = dftC5.getState().dictOrder.map(([v]) => v);
  assert.deepEqual(plain(dftOrder), ['A', 'B', 'C', 'D', 'E']);
  assert.deepEqual(plain(dftC5.getState().conflict.edge), ['E', 'A']);

  // Verify immediate parent is never pushed back (when A -> B pops, A is NOT pushed from B)
  const bPush = dftScenes.find(s => !s.newlyColored && s.containerAction === 'push' && s.currentItem?.to === 'B');
  assert.ok(bPush);
  assert.ok(bPush.container.every(item => !(item.from === 'B' && item.to === 'A')));

  // BFT on oddCycleC5: A(Red) -> B(Blue), E(Blue) -> C(Red), D(Red) -> conflict on C-D or D-C
  const bftC5 = domain.createModel(domain.createEmptyState('oddCycleC5', 'A', 'BFT'));
  bftC5.runCheck();
  const bftOrder = bftC5.getState().dictOrder.map(([v]) => v);
  assert.deepEqual(plain(bftOrder), ['A', 'B', 'E', 'C', 'D']);
  assert.equal(bftC5.getState().verdict, false);

  // Random graph generation produces both bipartite and odd-cycle graphs without edge crossings
  let seed = 1337;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  let sawTrue = false;
  let sawFalse = false;
  for (let i = 0; i < 24; i++) {
    const m = domain.createModel();
    m.generateRandom(rng);
    m.setMethod(i % 2 === 0 ? 'DFT' : 'BFT');
    m.runCheck();
    const st = m.getState();
    assert.equal(typeof st.verdict, 'boolean');
    if (st.verdict) sawTrue = true;
    else sawFalse = true;
  }
  assert.ok(sawTrue && sawFalse);
});

test('BiColorSceneCompiler renders borderless zones, Red/Blue vertices, Stack vs Queue, and clean SVG export', () => {
  const AlgoStruct = loadBiColorRuntime();
  const domain = AlgoStruct.domains.bicolor;
  const layout = domain.BiColorLayout;
  const compiler = domain.BiColorSceneCompiler;
  const light = AlgoStruct.core.CORE_THEMES.light;
  const dark = AlgoStruct.core.CORE_THEMES.dark;

  assert.equal(layout.CANVAS_W, 1360);
  assert.equal(layout.CANVAS_H, 684);
  const z1 = layout.getZones({ showPseudocode: true });
  const z2 = layout.getZones({ showPseudocode: false });
  assert.ok(z1.pseudocode && !z2.pseudocode);
  assert.ok(z2.container.h > z1.container.h);

  const model = domain.createModel(domain.createEmptyState('oddCycleC5', 'A', 'DFT'));
  const scenes = model.runCheck();

  // Step 0: unvisited green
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

  // Final conflict frame in dark theme: A/C/E Red, B/D Blue, conflict edge in DELETE
  const finalScene = scenes[scenes.length - 1];
  const finalDark = compiler.compile({
    snapA: { meta: finalScene, resolved: layout.resolve(finalScene, { showPseudocode: true }) },
    snapB: null,
    t: 0,
    theme: dark,
    viewOpts: { showPseudocode: true }
  });
  assert.equal(finalDark.records.find(r => r.id === 'graph-node-A').fill, dark.DELETE);
  assert.equal(finalDark.records.find(r => r.id === 'graph-node-B').fill, dark.VISIT);
  assert.ok(finalDark.backConnectors.some(c => c.color === dark.DELETE));
  const labels = finalDark.overlays.filter(o => o.kind === 'textLabel').map(o => o.text);
  assert.ok(labels.some(t => t.includes('Not Bi-Colored')));

  // SVG export for both DFT (Stack) and BFT (Queue) + showPseudocode false
  const plugin = AlgoStruct.getApp('bicolor');
  const engine = new AlgoStruct.core.SceneEngine(makeFakeCanvas(), {
    layoutEngine: plugin.layoutEngine,
    sceneCompiler: plugin.sceneCompiler,
    theme: light,
    viewOpts: { showPseudocode: true }
  });
  const snapsDft = AlgoStruct.families.graphTraversal.createTraversalSnapshots(scenes, model.getState());
  engine.snapshots = engine.resolveAllSnapshots(snapsDft);
  engine.currentSnapshotIndex = engine.snapshots.length - 1;

  const svgDft = engine.exportSvg();
  assert.ok(svgDft.includes('2-Coloring (DFT) Pseudocode'));
  assert.ok(svgDft.includes('Stack'));
  assert.ok(svgDft.includes('Dictionary (colorOf)'));
  assert.ok(svgDft.includes('Not Bi-Colored'));
  assert.equal(svgDft.includes('NaN'), false);

  const bftModel = domain.createModel(domain.createEmptyState('bipartiteSample', 'A', 'BFT'));
  const bftScenes = bftModel.runCheck();
  const snapsBft = AlgoStruct.families.graphTraversal.createTraversalSnapshots(bftScenes, bftModel.getState());
  engine.snapshots = engine.resolveAllSnapshots(snapsBft);
  engine.currentSnapshotIndex = engine.snapshots.length - 1;
  const svgBft = engine.exportSvg();
  assert.ok(svgBft.includes('2-Coloring (BFT) Pseudocode'));
  assert.ok(svgBft.includes('Queue'));
  assert.ok(svgBft.includes('Bi-Colored (true)'));
  assert.equal(svgBft.includes('NaN'), false);
});

test('BiColor toolbar supports Graph, Random, Method, Source, Check 2-Color, Reset, vertex click, and getStats', () => {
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

  const AlgoStruct = loadBiColorRuntime({ document: fakeDocument });
  const plugin = AlgoStruct.getApp('bicolor');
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
  const presetSelect = findEl(tb.element, n => n.id === 'bicolor-preset-select');
  const methodSelect = findEl(tb.element, n => n.id === 'bicolor-method-select');
  const sourceSelect = findEl(tb.element, n => n.id === 'bicolor-source-select');
  const checkBtn = findEl(tb.element, n => n.tagName === 'BUTTON' && nodeText(n) === 'Check 2-Color');
  const resetBtn = findEl(tb.element, n => n.tagName === 'BUTTON' && nodeText(n) === 'Reset');

  tb.update({ isBusy: false, canUndo: false, domainState, viewOpts });
  assert.equal(resetBtn.disabled, true);

  methodSelect.value = 'BFT';
  methodSelect.dispatch('change');
  assert.equal(domainState.method, 'BFT');

  checkBtn.dispatch('click');
  tb.update({ isBusy: false, canUndo: true, domainState, viewOpts });
  assert.equal(domainState.hasRun, true);
  assert.equal(domainState.verdict, true);
  assert.equal(resetBtn.disabled, false);

  presetSelect.value = 'oddCycleC5';
  presetSelect.dispatch('change');
  tb.update({ isBusy: false, canUndo: true, domainState, viewOpts });
  assert.equal(domainState.hasRun, false);
  assert.equal(sourceSelect.value, 'A');

  plugin.onRecordClick({ vertex: 'C', visited: false }, fakeEngine, tb);
  tb.update({ isBusy: false, canUndo: true, domainState, viewOpts });
  assert.equal(domainState.source, 'C');
  assert.equal(domainState.verdict, false);
  assert.equal(domainState.colorOf.C, 'Red');

  const stats = plugin.getStats(domainState);
  assert.equal(stats.rows.find(r => r.label === 'Method').value, 'BFT (Queue)');
  assert.ok(stats.rows.find(r => r.label === 'biColored').value.startsWith('false'));

  resetBtn.dispatch('click');
  tb.update({ isBusy: false, canUndo: true, domainState, viewOpts });
  assert.equal(domainState.hasRun, false);
  assert.equal(resetBtn.disabled, true);
});

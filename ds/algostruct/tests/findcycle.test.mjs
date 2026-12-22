import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function loadFindCycleRuntime(extraGlobals) {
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
    'apps/findcycle/model.js',
    'apps/findcycle/layout.js',
    'apps/findcycle/adapter.js',
    'apps/findcycle/descriptor.js',
    'apps/findcycle/app.js'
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

function assertValidSimpleCycle(gt, graph, cycle) {
  assert.ok(Array.isArray(cycle) && cycle.length >= 4, `Expected simple cycle of >=3 edges, got ${cycle}`);
  assert.equal(cycle[0], cycle[cycle.length - 1], 'Cycle must close on starting vertex');
  const inner = cycle.slice(0, -1);
  assert.equal(new Set(inner).size, inner.length, `Simple cycle vertices must be distinct: ${cycle}`);
  const edgeSet = new Set(graph.edges.map(([u, v]) => gt.edgeKey(u, v)));
  for (let i = 0; i < cycle.length - 1; i++) {
    assert.ok(edgeSet.has(gt.edgeKey(cycle[i], cycle[i + 1])), `Missing cycle edge ${cycle[i]}-${cycle[i + 1]}`);
  }
}

test('FindCycleModel detects and extracts valid simple cycles across all presets in DFT and BFT', () => {
  const AlgoStruct = loadFindCycleRuntime();
  const domain = AlgoStruct.domains.findcycle;
  const gt = AlgoStruct.families.graphTraversal;

  const expectations = [
    ['stemCycle', true],
    ['dftVsBft', true],
    ['treePlusCycle', true],
    ['triangle', true],
    ['forestAcyclic', false],
    ['singleTree', false],
    ['slides', true],
    ['disconnected', true],
    ['empty', false]
  ];

  for (const method of ['DFT', 'BFT']) {
    for (const [presetId, expected] of expectations) {
      const model = domain.createModel(domain.createEmptyState(presetId, null, method));
      const scenes = model.runCheck();
      const st = model.getState();
      assert.equal(st.verdict, expected, `${presetId} (${method}) verdict`);

      const graph = domain.getPreset(presetId);
      if (expected) {
        assertValidSimpleCycle(gt, graph, st.cycle);
        assert.ok(scenes.some(s => s.extractTrace && s.extractTrace.complete));
      } else {
        assert.deepEqual(plain(st.cycle), []);
        assert.deepEqual(plain(st.unprocessed), []);
      }
    }
  }
});

test('FindCycleModel excludes stems, contrasts DFT vs BFT cycle lengths, avoids backtracking, and uses sentinel pseudocode', () => {
  const AlgoStruct = loadFindCycleRuntime();
  const domain = AlgoStruct.domains.findcycle;
  const gt = AlgoStruct.families.graphTraversal;

  for (const method of ['DFT', 'BFT']) {
    const lines = domain.getPseudocode(method).map(l => l.text);
    assert.ok(lines.slice(0, -1).every(t => !/\breturn\b/i.test(t)), 'No inner return allowed');
    assert.equal(lines[2], 'found ← false; closing ← null');
    assert.equal(lines[13], 'found ← true; closing ← (v → w)');
    assert.equal(lines[14], 'return found ? extractCycle() : []');
  }

  // Stem + Cycle: A (stem) and F (tail) are excluded from the extracted cycle
  const stemDft = domain.createModel(domain.createEmptyState('stemCycle', 'A', 'DFT'));
  const stemScenes = stemDft.runCheck();
  const stemCycle = stemDft.getState().cycle;
  assert.ok(!stemCycle.includes('A') && !stemCycle.includes('F'), `Unexpected stem/tail in ${stemCycle}`);
  assert.deepEqual(plain(stemCycle), ['B', 'C', 'D', 'E', 'B']);

  // Verify immediate parent is never pushed back (when A -> B pops, A is not pushed from B)
  const bPush = stemScenes.find(s => s.containerAction === 'push' && s.currentItem?.to === 'B');
  assert.ok(bPush);
  assert.ok(bPush.container.every(item => !(item.from === 'B' && item.to === 'A')));

  // DFT vs BFT: DFT extracts 6-cycle [A,B,C,F,G,D,A], BFT extracts 3-cycle [A,D,E,A]
  const dftM = domain.createModel(domain.createEmptyState('dftVsBft', 'A', 'DFT'));
  dftM.runCheck();
  assert.deepEqual(plain(dftM.getState().cycle), ['A', 'B', 'C', 'F', 'G', 'D', 'A']);

  const bftM = domain.createModel(domain.createEmptyState('dftVsBft', 'A', 'BFT'));
  bftM.runCheck();
  assert.deepEqual(plain(bftM.getState().cycle), ['A', 'D', 'E', 'A']);

  // Triangle K3 in BFT exercises two-branch LCA extraction (lca = A)
  const triBft = domain.createModel(domain.createEmptyState('triangle', 'A', 'BFT'));
  const triScenes = triBft.runCheck();
  assert.ok(triScenes.some(s => s.extractTrace && s.extractTrace.wBranch.length >= 2 && s.extractTrace.lca === 'A'));
  assert.deepEqual(plain(triBft.getState().cycle), ['A', 'B', 'C', 'A']);

  // Random generator yields both cyclic and acyclic graphs with valid extracted cycles
  let seed = 4242;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  let sawCycle = false;
  let sawAcyclic = false;
  for (let i = 0; i < 24; i++) {
    const m = domain.createModel();
    m.generateRandom(rng);
    m.setMethod(i % 2 === 0 ? 'DFT' : 'BFT');
    m.runCheck();
    const st = m.getState();
    if (st.verdict) {
      sawCycle = true;
      assertValidSimpleCycle(gt, st.customGraph, st.cycle);
    } else {
      sawAcyclic = true;
      assert.deepEqual(plain(st.cycle), []);
    }
  }
  assert.ok(sawCycle && sawAcyclic);
});

test('FindCycleSceneCompiler renders borderless zones, Stack vs Queue, parentOf LCA jumps, and clean SVG export', () => {
  const AlgoStruct = loadFindCycleRuntime();
  const domain = AlgoStruct.domains.findcycle;
  const layout = domain.FindCycleLayout;
  const compiler = domain.FindCycleSceneCompiler;
  const light = AlgoStruct.core.CORE_THEMES.light;
  const dark = AlgoStruct.core.CORE_THEMES.dark;

  assert.equal(layout.CANVAS_W, 1360);
  assert.equal(layout.CANVAS_H, 684);
  const z1 = layout.getZones({ showPseudocode: true });
  const z2 = layout.getZones({ showPseudocode: false });
  assert.ok(z1.pseudocode && !z2.pseudocode);
  assert.ok(z2.container.h > z1.container.h);

  const model = domain.createModel(domain.createEmptyState('stemCycle', 'A', 'DFT'));
  const scenes = model.runCheck();

  const initFrame = compiler.compile({
    snapA: { meta: scenes[0], resolved: layout.resolve(scenes[0], { showPseudocode: true }) },
    snapB: null,
    t: 0,
    theme: light,
    viewOpts: { showPseudocode: true }
  });
  for (const id of ['A', 'B', 'C', 'D', 'E', 'F']) {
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
  assert.equal(finalDark.records.find(r => r.id === 'graph-node-B').fill, dark.EMPTY_FILL);
  assert.ok(finalDark.backConnectors.some(c => c.color === dark.DELETE));

  const plugin = AlgoStruct.getApp('findcycle');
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
  assert.ok(svgDft.includes('Cycle Finder (DFT) Pseudocode'));
  assert.ok(svgDft.includes('Stack'));
  assert.ok(svgDft.includes('Dictionary (parentOf)'));
  assert.ok(svgDft.includes('Unprocessed (Set)'));
  assert.ok(svgDft.includes('Extracted Cycle'));
  assert.equal(svgDft.includes('NaN'), false);

  const bftModel = domain.createModel(domain.createEmptyState('forestAcyclic', 'A', 'BFT'));
  const bftScenes = bftModel.runCheck();
  const snapsBft = AlgoStruct.families.graphTraversal.createTraversalSnapshots(bftScenes, bftModel.getState());
  engine.snapshots = engine.resolveAllSnapshots(snapsBft);
  engine.currentSnapshotIndex = engine.snapshots.length - 1;
  const svgBft = engine.exportSvg();
  assert.ok(svgBft.includes('Cycle Finder (BFT) Pseudocode'));
  assert.ok(svgBft.includes('Queue'));
  assert.ok(svgBft.includes('Acyclic'));
  assert.equal(svgBft.includes('NaN'), false);
});

test('FindCycle toolbar supports Graph, Random, Method, Start, Find Cycle, Reset, vertex click, and getStats', () => {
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

  const AlgoStruct = loadFindCycleRuntime({ document: fakeDocument });
  const plugin = AlgoStruct.getApp('findcycle');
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
  const presetSelect = findEl(tb.element, n => n.id === 'findcycle-preset-select');
  const methodSelect = findEl(tb.element, n => n.id === 'findcycle-method-select');
  const sourceSelect = findEl(tb.element, n => n.id === 'findcycle-source-select');
  const findBtn = findEl(tb.element, n => n.tagName === 'BUTTON' && nodeText(n) === 'Find Cycle');
  const resetBtn = findEl(tb.element, n => n.tagName === 'BUTTON' && nodeText(n) === 'Reset');

  tb.update({ isBusy: false, canUndo: false, domainState, viewOpts });
  assert.equal(resetBtn.disabled, true);

  methodSelect.value = 'BFT';
  methodSelect.dispatch('change');
  assert.equal(domainState.method, 'BFT');

  findBtn.dispatch('click');
  tb.update({ isBusy: false, canUndo: true, domainState, viewOpts });
  assert.equal(domainState.hasRun, true);
  assert.equal(domainState.verdict, true);
  assert.equal(resetBtn.disabled, false);

  presetSelect.value = 'dftVsBft';
  presetSelect.dispatch('change');
  tb.update({ isBusy: false, canUndo: true, domainState, viewOpts });
  assert.equal(domainState.hasRun, false);
  assert.equal(sourceSelect.value, 'A');

  plugin.onRecordClick({ vertex: 'D', visited: false }, fakeEngine, tb);
  tb.update({ isBusy: false, canUndo: true, domainState, viewOpts });
  assert.equal(domainState.source, 'D');
  assert.equal(domainState.verdict, true);

  const stats = plugin.getStats(domainState);
  assert.equal(stats.rows.find(r => r.label === 'Method').value, 'BFT (Queue)');
  assert.ok(stats.rows.find(r => r.label === 'Cycle').value.includes('→'));

  resetBtn.dispatch('click');
  tb.update({ isBusy: false, canUndo: true, domainState, viewOpts });
  assert.equal(domainState.hasRun, false);
  assert.equal(resetBtn.disabled, true);
});

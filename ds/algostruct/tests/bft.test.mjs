import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function loadBftRuntime() {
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
    'shared/js/families/graphTraversalCommon.js',
    'apps/bft/model.js',
    'apps/bft/layout.js',
    'apps/bft/adapter.js',
    'apps/bft/descriptor.js',
    'apps/bft/app.js'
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

test('BFT on slides graph from A produces exact FIFO level-order traversal, parentOf, and discarded edges', () => {
  const AlgoStruct = loadBftRuntime();
  const domain = AlgoStruct.domains.bft;
  const model = domain.createModel(domain.createEmptyState('slides', 'A', 'B'));

  const scenes = model.runBft('A');
  const st = plain(model.getState());

  assert.equal(st.hasRun, true);
  assert.deepEqual(st.traversal, ['A', 'C', 'D', 'H', 'G', 'E', 'F', 'B']);
  assert.deepEqual(st.parentOf, {
    A: null,
    C: 'A',
    D: 'A',
    H: 'A',
    G: 'C',
    E: 'D',
    F: 'D',
    B: 'H'
  });
  assert.equal(st.treeEdges.length, 7);

  // Initial dummy enqueue (null -> A)
  assert.ok(
    scenes.some(
      s => s.queueAction === 'enqueue' && s.queue.length === 1 && s.queue[0][0] === null && s.queue[0][1] === 'A'
    )
  );

  // Discarded already-visited edges (E discovered via D before H->E and G->E; F via D before E->F)
  const discarded = scenes
    .filter(s => s.alreadyVisited && s.currentEdge)
    .map(s => `${s.currentEdge[0]}->${s.currentEdge[1]}`);
  assert.deepEqual(plain(discarded), ['H->E', 'G->E', 'E->F']);
});

test('pathTo(B) after BFT(A) reconstructs shortest unweighted path A -> H -> B', () => {
  const AlgoStruct = loadBftRuntime();
  const domain = AlgoStruct.domains.bft;
  const model = domain.createModel(domain.createEmptyState('slides', 'A', 'B'));
  model.runBft('A');

  const pathScenes = model.runPathTo('B');
  const st = plain(model.getState());

  assert.deepEqual(st.lastPath, ['A', 'H', 'B']);
  assert.equal(pathScenes[pathScenes.length - 1].pathTrace.complete, true);
  assert.deepEqual(plain(pathScenes[pathScenes.length - 1].pathTrace.forwardPath), ['A', 'H', 'B']);
  assert.equal(pathScenes[pathScenes.length - 1].pathTrace.dictJumps.length, 2);
});

test('disconnected preset only visits reachable component and reports unreachable pathTo', () => {
  const AlgoStruct = loadBftRuntime();
  const domain = AlgoStruct.domains.bft;
  const model = domain.createModel(domain.createEmptyState('disconnected', 'A', 'H'));
  model.runBft('A');
  const st = plain(model.getState());

  assert.deepEqual(st.visited.slice().sort(), ['A', 'B', 'D', 'F']);

  const pathScenes = model.runPathTo('H');
  assert.equal(model.getState().lastPath, null);
  assert.equal(pathScenes[0].pathTrace.notReachable, true);
});

test('all 8 presets run BFT, keep identical fixed bounds across all steps, and reclaim space when pseudocode is hidden', () => {
  const AlgoStruct = loadBftRuntime();
  const gt = AlgoStruct.families.graphTraversal;
  const domain = AlgoStruct.domains.bft;
  const layout = domain.BftLayout;
  const compiler = domain.BftSceneCompiler;
  const theme = AlgoStruct.core.CORE_THEMES.light;

  const zonesWithPseudo = layout.getZones({ showPseudocode: true });
  const zonesNoPseudo = layout.getZones({ showPseudocode: false });
  assert.ok(zonesWithPseudo.pseudocode !== null);
  assert.equal(zonesNoPseudo.pseudocode, null);
  assert.ok(zonesNoPseudo.queue.h > zonesWithPseudo.queue.h, 'Queue should expand vertically when pseudocode is hidden');
  assert.ok(zonesNoPseudo.graph.w > zonesWithPseudo.graph.w, 'Graph should expand horizontally when pseudocode is hidden');

  const expectedBounds = layout.FIXED_BOUNDS;
  for (const preset of gt.GRAPH_PRESETS) {
    const model = domain.createModel(domain.createEmptyState(preset.id));
    const scenes = model.runBft(preset.defaultSource);
    assert.ok(scenes.length >= 4, `${preset.id} should emit multiple scenes`);

    for (const s of scenes) {
      for (const showPseudocode of [true, false]) {
        const resolved = layout.resolve(s, { showPseudocode });
        assert.deepEqual(plain(resolved.bounds), plain(expectedBounds));
        const compiled = compiler.compile({
          snapA: { meta: s, resolved },
          snapB: null,
          t: 0,
          theme,
          viewOpts: { showPseudocode }
        });
        assert.ok(compiled.records.length >= preset.nodes.length);
      }
    }
  }
});

test('BFT exports clean SVG without NaN for both pseudocode modes and grid4x4', () => {
  const AlgoStruct = loadBftRuntime();
  const plugin = AlgoStruct.getApp('bft');
  const domain = AlgoStruct.domains.bft;

  const model = domain.createModel(domain.createEmptyState('grid4x4', 'A', 'P'));
  const scenes = model.runBft('A');
  const snaps = AlgoStruct.core.TraceRecorder.fromMetaSnapshots(scenes, {
    getState: () => model.getState(),
    defaultStatus: 'keep'
  });

  const canvas = makeFakeCanvas();
  const engine = new AlgoStruct.core.SceneEngine(canvas, {
    layoutEngine: plugin.layoutEngine,
    sceneCompiler: plugin.sceneCompiler,
    themes: plugin.themes,
    initialViewOpts: { showPseudocode: true }
  });
  engine.snapshots = engine.resolveAllSnapshots(snaps);
  engine.currentIndex = engine.snapshots.length - 1;

  const svg1 = engine.exportSvg();
  assert.ok(svg1.includes('<svg ') && svg1.includes('</svg>'));
  assert.ok(svg1.includes('BFT Pseudocode'));
  assert.equal(svg1.includes('NaN'), false, 'SVG with pseudocode must not contain NaN');

  engine.viewOpts = { showPseudocode: false };
  engine.snapshots = engine.resolveAllSnapshots(snaps);
  const svg2 = engine.exportSvg();
  assert.ok(svg2.includes('<svg ') && svg2.includes('</svg>'));
  assert.equal(svg2.includes('BFT Pseudocode'), false);
  assert.equal(svg2.includes('NaN'), false, 'SVG without pseudocode must not contain NaN');
});

test('BFT cumulative enqueues, queue animations, circleFlash without blue ring, drawerTitle, help docs, and right-side dictionary arrows', () => {
  const AlgoStruct = loadBftRuntime();
  const domain = AlgoStruct.domains.bft;
  const layout = domain.BftLayout;
  const compiler = domain.BftSceneCompiler;
  const light = AlgoStruct.core.CORE_THEMES.light;
  const dark = AlgoStruct.core.CORE_THEMES.dark;

  // Descriptor contract
  assert.equal(domain.descriptor.drawerTitle, 'Inspector');
  assert.ok(typeof domain.descriptor.helpTitle === 'string' && domain.descriptor.helpTitle.length > 0);
  assert.ok(Array.isArray(domain.descriptor.helpSections) && domain.descriptor.helpSections.length >= 4);
  assert.ok(JSON.stringify(domain.descriptor.helpSections).includes('O(|V| + |E|)'));

  const legend = domain.descriptor.getLegendItems({}, light);
  assert.ok(legend.length >= 7);
  for (const item of legend) {
    assert.ok(['dot', 'line', 'dashedLine', 'colorBox'].includes(item.swatchKind));
    assert.ok(light[item.colorKey] && dark[item.colorKey]);
  }

  // Cumulative one-by-one enqueues from A in ascending alphabetical order (A->C, A->D, A->H)
  const model = domain.createModel(domain.createEmptyState('slides', 'A', 'B'));
  const scenes = model.runBft('A');
  const enqueuesFromA = scenes.filter(s => s.queueAction === 'enqueue' && s.currentVertex === 'A');
  assert.equal(enqueuesFromA.length, 3);
  assert.deepEqual(
    plain(enqueuesFromA.map(s => `${s.newCandidateEdge[0]}->${s.newCandidateEdge[1]}`)),
    ['A->C', 'A->D', 'A->H']
  );
  assert.deepEqual(plain(enqueuesFromA.map(s => s.candidateEdges.length)), [1, 2, 3]);

  // Every step exposes non-empty status text and clean borderless interpolation frames
  const snaps = AlgoStruct.core.TraceRecorder.fromMetaSnapshots(scenes, {
    getState: () => model.getState(),
    defaultStatus: 'update'
  });
  for (const snap of snaps) {
    assert.ok(snap.text.length > 0);
    assert.equal(snap.status, 'update');
  }

  for (let i = 0; i < scenes.length - 1; i++) {
    const resA = layout.resolve(scenes[i], { showPseudocode: true });
    const resB = layout.resolve(scenes[i + 1], { showPseudocode: true });
    const frame = compiler.compile({
      snapA: { meta: scenes[i], resolved: resA },
      snapB: { meta: scenes[i + 1], resolved: resB },
      t: 0.5,
      theme: light,
      viewOpts: { showPseudocode: true }
    });
    assert.equal(frame.overlays.filter(o => o.kind === 'strokeRect').length, 0);
    for (const ov of frame.overlays) {
      if (ov.kind === 'fillRect') {
        assert.ok(!ov.stroke && !ov.lineWidth, 'All fillRect cells must be borderless');
      }
    }
    for (const rec of frame.records) {
      assert.equal(rec.tooltip, undefined);
      if (rec.shape === 'circle') {
        assert.equal(rec.stroke, light.TRANSPARENT);
        if (rec.text) assert.equal(rec.textColor, light.VAL_TEXT);
      }
    }
  }

  // Visit step emits circleFlash without blue focus ring
  const visitA = scenes.find(s => s.newVisited === 'A');
  const compiledVisit = compiler.compile({
    snapA: { meta: visitA, resolved: layout.resolve(visitA, { showPseudocode: true }) },
    snapB: null,
    t: 0,
    theme: dark,
    viewOpts: { showPseudocode: true }
  });
  assert.equal(compiledVisit.animated, true);
  assert.ok(compiledVisit.overlays.some(o => o.kind === 'circleFlash'));
  assert.equal(compiledVisit.records.find(r => r.id === 'graph-node-A').ringColor, null);

  // Dequeue mid-frame emits quadArc arrow and flying label while suppressing stationary Edge slot text
  const deqIdx = scenes.findIndex(s => s.queueAction === 'dequeue' && s.currentEdge[1] === 'C');
  assert.ok(deqIdx > 0);
  const deqMid = compiler.compile({
    snapA: { meta: scenes[deqIdx - 1], resolved: layout.resolve(scenes[deqIdx - 1], { showPseudocode: true }) },
    snapB: { meta: scenes[deqIdx], resolved: layout.resolve(scenes[deqIdx], { showPseudocode: true }) },
    t: 0.45,
    theme: light,
    viewOpts: { showPseudocode: true }
  });
  assert.ok(
    deqMid.topConnectors.some(c => c.route === 'quadArc'),
    'Dequeue must render curved quadArc arrow in topConnectors above all overlays'
  );
  const zones = layout.getZones({ showPseudocode: true });
  const midArrows = deqMid.topConnectors.filter(
    c => c.inlineArrow && c.route === 'line' && c.showHead && c.x1 > zones.queue.x + zones.queue.w / 2 && c.x2 < zones.edge.x + zones.edge.w / 2
  );
  assert.equal(midArrows.length, 1, 'Only the flying dequeued vector arrow should be drawn mid-flight');
  assert.equal(midArrows[0].color, light.PTR_BLUE, 'Flying dequeue vector arrow must be blue (PTR_BLUE)');
  const flyingA = deqMid.overlays.find(
    o => o.kind === 'textLabel' && o.text === 'A' && Math.abs(o.y - midArrows[0].y1) < 0.01 && o.x < midArrows[0].x1 && o.x > zones.queue.x + zones.queue.w / 2
  );
  const flyingC = deqMid.overlays.find(
    o => o.kind === 'textLabel' && o.text === 'C' && Math.abs(o.y - midArrows[0].y1) < 0.01 && o.x >= midArrows[0].x2 && o.x < zones.edge.x + zones.edge.w / 2
  );
  assert.ok(flyingA && flyingC, 'Flying dequeued cell should display A and C around the blue vector arrow');
  const unicodeArrowsOutsidePseudo = deqMid.overlays.filter(o => {
    if (o.kind !== 'textLabel' || !String(o.text).includes('→')) return false;
    const inPseudo = o.x >= zones.pseudocode.x && o.x <= zones.pseudocode.x + zones.pseudocode.w && o.y >= zones.pseudocode.y && o.y <= zones.pseudocode.y + zones.pseudocode.h;
    return !inPseudo && !String(o.text).startsWith('Path:');
  });
  assert.equal(unicodeArrowsOutsidePseudo.length, 0, 'Queue, Edge, and Dictionary must use vector arrows instead of Unicode →');
  assert.ok(deqMid.topConnectors.filter(c => c.inlineArrow).every(c => c.color === light.PTR_BLUE), 'All inline vector arrows must be blue');

  // Path reconstruction dictionary arrows are right-side uniform width with outgoing Y < incoming Y (top-to-bottom dictionary)
  const pathScenes = model.runPathTo('B');
  const finalPath = pathScenes[pathScenes.length - 1];
  const compiledPath = compiler.compile({
    snapA: { meta: finalPath, resolved: layout.resolve(finalPath, { showPseudocode: true }) },
    snapB: null,
    t: 0,
    theme: light,
    viewOpts: { showPseudocode: true }
  });
  const dictPolys = compiledPath.connectors.filter(c => c.route === 'polyline');
  assert.equal(dictPolys.length, 2);
  assert.equal(dictPolys[0].points[1].x, dictPolys[1].points[1].x);
  assert.ok(dictPolys[1].points[0].y < dictPolys[0].points[3].y);

  // Forward Path banner under Traversal uses drawn blue vector arrows (no Unicode →)
  const pathBannerY = zones.traversal.y + zones.traversal.h + 15;
  const pathArrows = compiledPath.topConnectors.filter(c => c.inlineArrow && Math.abs(c.y1 - pathBannerY) < 0.01);
  assert.equal(pathArrows.length, 2, 'Path banner should render 2 drawn blue vector arrows for A -> H -> B');
  assert.ok(pathArrows.every(c => c.route === 'line' && c.showHead && c.color === light.PTR_BLUE));
  assert.equal(
    compiledPath.overlays.filter(o => o.kind === 'textLabel' && String(o.text).includes('→') && Math.abs(o.y - pathBannerY) < 1).length,
    0,
    'Path banner must not use Unicode → text'
  );

  // clearPath resets pathTo state
  const cleared = model.clearPath();
  assert.equal(model.getState().lastPath, null);
  assert.equal(cleared[0].pathTrace, null);
});

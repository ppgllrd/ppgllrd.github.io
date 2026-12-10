import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function loadDftRuntime() {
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
    'apps/dft/model.js',
    'apps/dft/layout.js',
    'apps/dft/adapter.js',
    'apps/dft/descriptor.js',
    'apps/dft/app.js'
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

test('DFT on slides graph from A reproduces exact lecture slide traversal and parentOf', () => {
  const AlgoStruct = loadDftRuntime();
  const domain = AlgoStruct.domains.dft;
  const model = domain.createModel(domain.createEmptyState('slides', 'A', 'B'));

  const scenes = model.runDft('A');
  const st = plain(model.getState());

  assert.equal(st.hasRun, true);
  assert.deepEqual(st.traversal, ['A', 'C', 'G', 'E', 'D', 'F', 'H', 'B']);
  assert.deepEqual(st.parentOf, {
    A: null,
    C: 'A',
    G: 'C',
    E: 'G',
    D: 'E',
    F: 'D',
    H: 'E',
    B: 'H'
  });
  assert.equal(st.treeEdges.length, 7);

  // Verify initial dummy push (null -> A) and already-visited discard steps
  assert.ok(scenes.some(s => s.stackAction === 'push' && s.stack.length === 1 && s.stack[0][0] === null && s.stack[0][1] === 'A'));
  const discarded = scenes
    .filter(s => s.alreadyVisited && s.currentEdge)
    .map(s => `${s.currentEdge[0]}->${s.currentEdge[1]}`);
  assert.deepEqual(plain(discarded), ['E->F', 'A->D', 'A->H']);
});

test('pathTo(B) after DFT(A) reconstructs exact path and highlights steps', () => {
  const AlgoStruct = loadDftRuntime();
  const domain = AlgoStruct.domains.dft;
  const model = domain.createModel(domain.createEmptyState('slides', 'A', 'B'));
  model.runDft('A');

  const pathScenes = model.runPathTo('B');
  const st = plain(model.getState());

  assert.deepEqual(st.lastPath, ['A', 'C', 'G', 'E', 'H', 'B']);
  assert.equal(pathScenes[pathScenes.length - 1].pathTrace.complete, true);
  assert.deepEqual(plain(pathScenes[pathScenes.length - 1].pathTrace.forwardPath), ['A', 'C', 'G', 'E', 'H', 'B']);
  assert.equal(pathScenes[pathScenes.length - 1].pathTrace.dictJumps.length, 5);
});

test('disconnected preset only visits reachable component and reports unreachable pathTo', () => {
  const AlgoStruct = loadDftRuntime();
  const domain = AlgoStruct.domains.dft;
  const model = domain.createModel(domain.createEmptyState('disconnected', 'A', 'H'));
  model.runDft('A');
  const st = plain(model.getState());

  assert.deepEqual(st.visited.slice().sort(), ['A', 'B', 'D', 'F']);

  const pathScenes = model.runPathTo('H');
  assert.equal(model.getState().lastPath, null);
  assert.equal(pathScenes[0].pathTrace.notReachable, true);
});

test('all 8 presets run DFT, keep identical fixed bounds across all steps, and reclaim space when pseudocode is hidden', () => {
  const AlgoStruct = loadDftRuntime();
  const gt = AlgoStruct.families.graphTraversal;
  const domain = AlgoStruct.domains.dft;
  const layout = domain.DftLayout;
  const compiler = domain.DftSceneCompiler;
  const theme = AlgoStruct.core.CORE_THEMES.light;

  assert.equal(gt.GRAPH_PRESETS.length, 8);
  assert.ok(gt.getPreset('grid4x4').nodes.length === 16);
  assert.ok(gt.getPreset('grid4x4').edges.length === 24);
  assert.ok(gt.getPreset('k5').nodes.length === 5);
  assert.ok(gt.getPreset('k5').edges.length === 10);

  const zonesWithPseudo = layout.getZones({ showPseudocode: true });
  const zonesNoPseudo = layout.getZones({ showPseudocode: false });
  assert.ok(zonesWithPseudo.pseudocode !== null);
  assert.equal(zonesNoPseudo.pseudocode, null);
  assert.ok(zonesNoPseudo.stack.h > zonesWithPseudo.stack.h, 'Stack should expand vertically when pseudocode is hidden');
  assert.ok(zonesNoPseudo.graph.w > zonesWithPseudo.graph.w, 'Graph should expand horizontally when pseudocode is hidden');

  const expectedBounds = layout.FIXED_BOUNDS;
  for (const preset of gt.GRAPH_PRESETS) {
    const model = domain.createModel(domain.createEmptyState(preset.id));
    const scenes = model.runDft(preset.defaultSource);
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

test('DFT exports clean SVG without NaN for both pseudocode modes and grid4x4', () => {
  const AlgoStruct = loadDftRuntime();
  const plugin = AlgoStruct.getApp('dft');
  const domain = AlgoStruct.domains.dft;

  const model = domain.createModel(domain.createEmptyState('grid4x4', 'A', 'P'));
  const scenes = model.runDft('A');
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
  assert.ok(svg1.includes('DFT Pseudocode'));
  assert.equal(svg1.includes('NaN'), false, 'SVG with pseudocode must not contain NaN');

  engine.viewOpts = { showPseudocode: false };
  engine.snapshots = engine.resolveAllSnapshots(snaps);
  const svg2 = engine.exportSvg();
  assert.ok(svg2.includes('<svg ') && svg2.includes('</svg>'));
  assert.equal(svg2.includes('DFT Pseudocode'), false);
  assert.equal(svg2.includes('NaN'), false, 'SVG without pseudocode must not contain NaN');
});

test('DFT uses borderless nodes/squares, no zone frames, red vertex text, no tooltips, step status texts, smooth interpolation, and clearPath', () => {
  const AlgoStruct = loadDftRuntime();
  const domain = AlgoStruct.domains.dft;
  const layout = domain.DftLayout;
  const compiler = domain.DftSceneCompiler;
  const theme = AlgoStruct.core.CORE_THEMES.light;

  const model = domain.createModel(domain.createEmptyState('slides', 'A', 'B'));
  const scenes = model.runDft('A');
  const snaps = AlgoStruct.core.TraceRecorder.fromMetaSnapshots(scenes, {
    getState: () => model.getState(),
    defaultStatus: 'update'
  });

  for (const snap of snaps) {
    assert.ok(snap.text.length > 0, 'Every DFT step must expose descriptive text for the status bar');
    assert.equal(snap.status, 'update');
  }

  // Check mid-interpolation frames (push, pop arc flight, visit, alreadyVisited)
  for (let i = 0; i < scenes.length - 1; i++) {
    const resA = layout.resolve(scenes[i], { showPseudocode: true });
    const resB = layout.resolve(scenes[i + 1], { showPseudocode: true });
    for (const t of [0.25, 0.5, 0.85]) {
      const frame = compiler.compile({
        snapA: { meta: scenes[i], resolved: resA },
        snapB: { meta: scenes[i + 1], resolved: resB },
        t,
        theme,
        viewOpts: { showPseudocode: true }
      });
      assert.equal(
        frame.overlays.filter(o => o.kind === 'strokeRect').length,
        0,
        'Zone frames (strokeRect) must not be drawn'
      );
      for (const ov of frame.overlays) {
        if (ov.kind === 'fillRect') {
          assert.ok(!ov.stroke && !ov.lineWidth, 'All fillRect squares/pills must be borderless');
        }
      }
      for (const rec of frame.records) {
        assert.equal(rec.tooltip, undefined, 'Vertex records must not attach broken tooltips');
        if (rec.shape === 'circle') {
          assert.equal(rec.stroke, theme.TRANSPARENT, 'Circles must be borderless');
          if (rec.text) assert.equal(rec.textColor, theme.VAL_TEXT, 'Vertex letters must always be red');
        }
      }
    }
  }

  // Verify clearPath resets pathTo state
  model.runPathTo('B');
  assert.ok(Array.isArray(model.getState().lastPath));
  const cleared = model.clearPath();
  assert.equal(model.getState().lastPath, null);
  assert.equal(cleared[0].pathTrace, null);
  assert.ok(cleared[0].text.includes('Path cleared'));
});

test('DFT legend swatches, O(|V|+|E|) help docs, cumulative one-by-one pushes, circleFlash, center-to-center pathTo arcs, and dark contrast', () => {
  const AlgoStruct = loadDftRuntime();
  const domain = AlgoStruct.domains.dft;
  const light = AlgoStruct.core.CORE_THEMES.light;
  const dark = AlgoStruct.core.CORE_THEMES.dark;

  // Legend items all specify swatchKind and valid colorKey
  const items = domain.descriptor.getLegendItems({}, light);
  assert.ok(items.length >= 7);
  for (const item of items) {
    assert.ok(['dot', 'line', 'dashedLine', 'colorBox'].includes(item.swatchKind), `Invalid swatchKind on ${item.id}`);
    assert.ok(light[item.colorKey] && dark[item.colorKey], `Missing theme token ${item.colorKey}`);
  }

  // Drawer title avoids "undefined & Log" button text
  assert.equal(domain.descriptor.drawerTitle, 'Inspector');

  // Help uses chrome.js helpTitle + helpSections schema and documents O(|V| + |E|)
  assert.ok(typeof domain.descriptor.helpTitle === 'string' && domain.descriptor.helpTitle.length > 0);
  assert.ok(Array.isArray(domain.descriptor.helpSections) && domain.descriptor.helpSections.length >= 4);
  const helpText = JSON.stringify(domain.descriptor.helpSections);
  assert.ok(helpText.includes('O(|V| + |E|)'), 'Help must document O(|V| + |E|) complexity');

  // Dark mode uses a darker visited background for crisp red label contrast
  assert.notEqual(dark.GRAPH_VISITED_BG, light.GRAPH_VISITED_BG);
  assert.equal(light.GRAPH_VISITED_BG, light.HEAP_HEAPIFIED);

  // One-by-one cumulative neighbor pushes for vertex A (neighbors H, D, C)
  const model = domain.createModel(domain.createEmptyState('slides', 'A', 'B'));
  const scenes = model.runDft('A');
  const pushesFromA = scenes.filter(s => s.stackAction === 'push' && s.currentVertex === 'A');
  assert.equal(pushesFromA.length, 3);
  assert.deepEqual(plain(pushesFromA.map(s => s.candidateEdges.length)), [1, 2, 3]);
  assert.deepEqual(plain(pushesFromA.map(s => s.pushedCount)), [1, 1, 1]);

  // Visit step emits circleFlash, marks frame animated, and suppresses blue ringColor
  const visitA = scenes.find(s => s.newVisited === 'A');
  const compiledVisit = domain.DftSceneCompiler.compile({
    snapA: { meta: visitA, resolved: domain.DftLayout.resolve(visitA, { showPseudocode: true }) },
    snapB: null,
    t: 0,
    theme: dark,
    viewOpts: { showPseudocode: true }
  });
  assert.equal(compiledVisit.animated, true);
  assert.ok(compiledVisit.overlays.some(o => o.kind === 'circleFlash'));
  const nodeARec = compiledVisit.records.find(r => r.id === 'graph-node-A');
  assert.equal(nodeARec.ringColor, null, 'Flashing node must not also render blue focus ring');

  // Edge label Y does not shift upward on alreadyVisited discard step
  const discardIdx = scenes.findIndex(s => s.alreadyVisited);
  assert.ok(discardIdx > 0);
  const popBeforeDiscard = scenes[discardIdx - 1];
  const discardScene = scenes[discardIdx];
  const zones = domain.DftLayout.getZones({ showPseudocode: true });
  const expectedEdgeCy = zones.edge.y + zones.edge.h / 2 + 0.5;
  for (const sc of [popBeforeDiscard, discardScene]) {
    const cf = domain.DftSceneCompiler.compile({
      snapA: { meta: sc, resolved: domain.DftLayout.resolve(sc, { showPseudocode: true }) },
      snapB: null,
      t: 0,
      theme: light,
      viewOpts: { showPseudocode: true }
    });
    const edgeFrom = cf.overlays.find(
      o => o.kind === 'textLabel' && o.text === 'E' && o.x >= zones.edge.x && o.x <= zones.edge.x + zones.edge.w && Math.abs(o.y - expectedEdgeCy) < 0.01
    );
    const edgeTo = cf.overlays.find(
      o => o.kind === 'textLabel' && o.text === 'F' && o.x >= zones.edge.x && o.x <= zones.edge.x + zones.edge.w && Math.abs(o.y - expectedEdgeCy) < 0.01
    );
    const edgeArrow = cf.topConnectors.find(
      c => c.inlineArrow && c.route === 'line' && c.showHead && c.x1 >= zones.edge.x && c.x2 <= zones.edge.x + zones.edge.w && Math.abs(c.y1 - expectedEdgeCy) < 0.01
    );
    assert.ok(edgeFrom && edgeTo, 'Edge slot should display E and F labels at stationary Y');
    assert.ok(edgeArrow, 'Edge slot should render a vector arrow connector');
    assert.equal(edgeArrow.color, light.PTR_BLUE, 'Edge slot vector arrow must be blue (PTR_BLUE)');
    const unicodeArrowsOutsidePseudo = cf.overlays.filter(o => {
      if (o.kind !== 'textLabel' || !String(o.text).includes('→')) return false;
      const inPseudo = o.x >= zones.pseudocode.x && o.x <= zones.pseudocode.x + zones.pseudocode.w && o.y >= zones.pseudocode.y && o.y <= zones.pseudocode.y + zones.pseudocode.h;
      return !inPseudo && !String(o.text).startsWith('Path:');
    });
    assert.equal(unicodeArrowsOutsidePseudo.length, 0, 'Stack, Edge, and Dictionary must use vector arrows instead of Unicode →');
    assert.ok(cf.topConnectors.filter(c => c.inlineArrow).every(c => c.color === light.PTR_BLUE), 'All inline vector arrows must be blue');
    if (sc === popBeforeDiscard) {
      assert.ok(
        cf.topConnectors.some(c => c.route === 'quadArc'),
        'Pop extraction arrow must be placed in topConnectors so it renders above all overlays'
      );
    }
  }

  // Spanning tree pathTo curved arcs start/end at right margin (x + r, y); Dictionary jumps are left-down-right rounded polylines; Traversal chips stay GRAPH_VISITED_BG
  const pathScenes = model.runPathTo('B');
  const finalPath = pathScenes[pathScenes.length - 1];
  const compiledPath = domain.DftSceneCompiler.compile({
    snapA: { meta: finalPath, resolved: domain.DftLayout.resolve(finalPath, { showPseudocode: true }) },
    snapB: null,
    t: 0,
    theme: light,
    viewOpts: { showPseudocode: true }
  });
  const treeNodes = [...compiledPath.records.filter(r => r.id.startsWith('tree-node-'))];
  const treeArcs = compiledPath.connectors.filter(c => c.route === 'quadArc');
  assert.equal(treeArcs.length, 5);
  for (const arc of treeArcs) {
    const startOk = treeNodes.some(n => Math.abs((n.x + n.r) - arc.x1) < 0.01 && Math.abs(n.y - arc.y1) < 0.01);
    const endOk = treeNodes.some(n => Math.abs((n.x + n.r) - arc.x2) < 0.01 && Math.abs(n.y - arc.y2) < 0.01);
    assert.ok(startOk && endOk, 'Spanning tree pathTo arc must start and end at right margin vertical center');
  }

  const dictPolys = compiledPath.connectors.filter(c => c.route === 'polyline');
  assert.equal(dictPolys.length, 5);
  const laneXValues = new Set();
  for (const poly of dictPolys) {
    assert.equal(poly.points.length, 4);
    assert.ok(poly.points[1].x > poly.points[0].x, 'Dictionary jump must exit to the right');
    assert.equal(poly.points[1].x, poly.points[2].x, 'Dictionary jump middle segment must be vertical');
    assert.ok(poly.points[3].x < poly.points[2].x, 'Dictionary jump must turn left into target key');
    assert.ok(poly.cornerRadius > 0, 'Dictionary jump must have rounded corners');
    laneXValues.add(Number(poly.points[1].x.toFixed(3)));
  }
  assert.equal(laneXValues.size, 1, 'All dictionary pathTo arrows must share the same horizontal width/lane');
  // On each shared intermediate row (top-to-bottom dictionary), outgoing arrow leaves slightly HIGHER (smaller Y) than incoming arrow enters
  for (let i = 0; i < dictPolys.length - 1; i++) {
    const incomingY = dictPolys[i].points[3].y;
    const outgoingY = dictPolys[i + 1].points[0].y;
    assert.ok(outgoingY < incomingY, `Outgoing Y (${outgoingY}) should be slightly higher than incoming Y (${incomingY}) to avoid crossing`);
  }

  // Forward Path banner under Traversal uses drawn blue vector arrows (no Unicode →)
  const pathBannerY = zones.traversal.y + zones.traversal.h + 15;
  const pathArrows = compiledPath.topConnectors.filter(c => c.inlineArrow && Math.abs(c.y1 - pathBannerY) < 0.01);
  assert.equal(pathArrows.length, 5, 'Path banner should render 5 drawn blue vector arrows for 6-node path');
  assert.ok(pathArrows.every(c => c.route === 'line' && c.showHead && c.color === light.PTR_BLUE));
  assert.equal(
    compiledPath.overlays.filter(o => o.kind === 'textLabel' && String(o.text).includes('→') && Math.abs(o.y - pathBannerY) < 1).length,
    0,
    'Path banner must not use Unicode → text'
  );

  const travChips = compiledPath.overlays.filter(
    o =>
      o.kind === 'fillRect' &&
      o.x >= zones.traversal.x &&
      o.x <= zones.traversal.x + zones.traversal.w &&
      o.y >= zones.traversal.y &&
      o.y <= zones.traversal.y + zones.traversal.h
  );
  assert.equal(travChips.length, 8);
  for (const chip of travChips) {
    assert.equal(chip.fill, light.GRAPH_VISITED_BG, 'Traversal chip color must stay unchanged during pathTo');
  }
});

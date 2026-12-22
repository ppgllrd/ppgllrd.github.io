import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

function makeMockCanvas() {
  const ctx = {
    save() {},
    restore() {},
    setTransform() {},
    clearRect() {},
    fillRect() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    stroke() {},
    fill() {},
    arc() {},
    fillText() {},
    strokeText() {},
    measureText(str) {
      return { width: String(str).length * 7 };
    },
    translate() {},
    scale() {},
    rotate() {},
    roundRect() {},
    clip() {}
  };
  return {
    width: 1360,
    height: 700,
    style: {},
    parentElement: {
      clientWidth: 1360,
      clientHeight: 700,
      getBoundingClientRect() {
        return { width: 1360, height: 700, left: 0, top: 0 };
      }
    },
    getBoundingClientRect() {
      return { width: 1360, height: 700, left: 0, top: 0 };
    },
    getContext() {
      return ctx;
    },
    addEventListener() {},
    removeEventListener() {}
  };
}

function loadApp() {
  return loadAlgoStruct([
    'shared/js/core/SceneEngine.js',
    'shared/js/ui/icons.js',
    'shared/js/ui/session.js',
    'shared/js/ui/chrome.js',
    'shared/js/families/graphLayout.js',
    'apps/weighteddigraph/model.js',
    'apps/weighteddigraph/layout.js',
    'apps/weighteddigraph/adapter.js',
    'apps/weighteddigraph/descriptor.js',
    'apps/weighteddigraph/app.js'
  ]);
}

test('weighteddigraph model: addVertex, asymmetric addDiEdge, antiparallel weights, self-loops, overwrite, missing vertex', () => {
  const AlgoStruct = loadApp();
  const wd = AlgoStruct.domains.weighteddigraph;
  const model = wd.createModel(wd.createEmptyState('empty'));

  model.addVertex('A');
  model.addVertex('B');
  model.addVertex('C');
  assert.deepEqual(model.getState().vertices, ['A', 'B', 'C']);

  // Missing destination rejected
  const missSnaps = model.addDiEdge('A', 'Z', 5);
  assert.ok(missSnaps.some(s => /GraphException/.test(s.meta?.resultText || '')));
  assert.match(model.getState().lastResult.text, /GraphException/);
  assert.equal(wd.listEdges(model.getState()).length, 0);

  // Asymmetric directed edge A -> B (4)
  model.addDiEdge('A', 'B', 4);
  assert.equal(wd.getEdgeEntry(model.getState(), 'A', 'B')?.w, 4);
  assert.equal(wd.getEdgeEntry(model.getState(), 'B', 'A'), null);

  // Antiparallel edge B -> A (9) with independent weight
  model.addDiEdge('B', 'A', 9);
  assert.equal(wd.getEdgeEntry(model.getState(), 'A', 'B')?.w, 4);
  assert.equal(wd.getEdgeEntry(model.getState(), 'B', 'A')?.w, 9);

  // Self-loop A -> A (5) supported
  model.addDiEdge('A', 'A', 5);
  assert.equal(wd.getEdgeEntry(model.getState(), 'A', 'A')?.w, 5);
  assert.equal(wd.listEdges(model.getState()).length, 3);

  // Overwrite weight of A -> B only
  model.addDiEdge('A', 'B', 11);
  assert.equal(wd.getEdgeEntry(model.getState(), 'A', 'B')?.w, 11);
  assert.equal(wd.getEdgeEntry(model.getState(), 'B', 'A')?.w, 9);
});

test('weighteddigraph model: deleteDiEdge is asymmetric and deleteVertex cleans incoming entries before deleting u last', () => {
  const AlgoStruct = loadApp();
  const wd = AlgoStruct.domains.weighteddigraph;
  const model = wd.createModel(wd.createEmptyState('sample'));

  // Sample has A->B (4) and B->A (2)
  assert.equal(wd.getEdgeEntry(model.getState(), 'A', 'B')?.w, 4);
  assert.equal(wd.getEdgeEntry(model.getState(), 'B', 'A')?.w, 2);

  model.deleteDiEdge('A', 'B');
  assert.equal(wd.getEdgeEntry(model.getState(), 'A', 'B'), null);
  assert.equal(wd.getEdgeEntry(model.getState(), 'B', 'A')?.w, 2);

  // Delete C: B->C (3), A->C (6) removed before C's own dictionary entry (with C->D (1)) disappears
  const delSnaps = model.deleteVertex('C');
  const stepWithCrossC = delSnaps.find(s => (s.meta?.crossKeys || []).includes('C'));
  assert.ok(stepWithCrossC, 'Expected a step crossing out key C last');
  assert.equal(stepWithCrossC.state.adj.A.some(e => e.v === 'C'), false);
  assert.equal(stepWithCrossC.state.adj.B.some(e => e.v === 'C'), false);
  assert.ok(stepWithCrossC.state.adj.C, 'Key C should still exist when crossed out last');

  const finalSt = model.getState();
  assert.equal(finalSt.adj.C, undefined);
  assert.equal(wd.getPredecessors(finalSt, 'D').some(e => e.v === 'C'), false);
});

test('weighteddigraph model: successors and predecessors both return (vertex, weight) pairs with incremental querySet', () => {
  const AlgoStruct = loadApp();
  const wd = AlgoStruct.domains.weighteddigraph;
  const model = wd.createModel(wd.createEmptyState('sample'));

  // A has successors B(4), C(6)
  const succSnaps = model.querySuccessors('A');
  const succItemsLast = succSnaps.filter(s => s.meta?.querySet).pop().meta.querySet.items;
  assert.deepEqual(succItemsLast, ['(B, 4)', '(C, 6)']);
  assert.equal(model.getState().lastResult.text, 'successors(A) = { (B, 4), (C, 6) }');

  // C has predecessors A(6), B(3)
  const predSnaps = model.queryPredecessors('C');
  const predItemsLast = predSnaps.filter(s => s.meta?.querySet).pop().meta.querySet.items;
  assert.deepEqual(predItemsLast, ['(A, 6)', '(B, 3)']);
  assert.equal(model.getState().lastResult.text, 'predecessors(C) = { (A, 6), (B, 3) }');

  // Sink E has empty successors
  model.querySuccessors('E');
  assert.equal(model.getState().lastResult.text, 'successors(E) = ∅');

  // Cycle preset includes self-loop A->A(5) and D->A(4)
  const cycleModel = wd.createModel(wd.createEmptyState('cycle'));
  cycleModel.queryPredecessors('A');
  assert.equal(cycleModel.getState().lastResult.text, 'predecessors(A) = { (A, 5), (D, 4) }');

  // outDegree / inDegree / numberOfEdges (no division by 2)
  model.queryOutDegree('B');
  assert.equal(model.getState().lastResult.text, 'outDegree(B) = 3');
  model.queryInDegree('C');
  assert.equal(model.getState().lastResult.text, 'inDegree(C) = 2');
  model.queryNumEdges();
  assert.equal(model.getState().lastResult.text, 'numberOfEdges() = 6');
  model.queryEdges();
  assert.match(model.getState().lastResult.text, /\(A → B, 4\)/);
  assert.match(model.getState().lastResult.text, /\(B → A, 2\)/);
});

test('weighteddigraph scene: curved antiparallel arcs, self-loop weight pill, directed hover highlight, light/dark SVG', () => {
  const AlgoStruct = loadApp();
  const wd = AlgoStruct.domains.weighteddigraph;
  const app = AlgoStruct.getApp('weighteddigraph');
  const canvas = makeMockCanvas();
  globalThis.addEventListener = () => {};
  globalThis.removeEventListener = () => {};
  globalThis.requestAnimationFrame = () => 1;
  globalThis.cancelAnimationFrame = () => {};

  const engine = new AlgoStruct.core.SceneEngine(canvas, {
    layoutEngine: app.layoutEngine,
    sceneCompiler: app.sceneCompiler,
    theme: AlgoStruct.core.CORE_THEMES.light
  });

  const cycleModel = wd.createModel(wd.createEmptyState('sample'));
  const snaps = cycleModel.showCurrent('Ready.');
  engine.enqueueOperation(snaps, true);
  const scene = engine.currentScene();

  // Antiparallel A->B and B->A must both be curved quadArc with distinct weight pill coordinates
  const ab = scene.connectors.find(c => c.id === 'wd-edge:A->B');
  const ba = scene.connectors.find(c => c.id === 'wd-edge:B->A');
  assert.equal(ab?.route, 'quadArc');
  assert.equal(ba?.route, 'quadArc');

  const wAB = scene.overlays.find(o => o.id === 'wd-edge-w:A->B');
  const wBA = scene.overlays.find(o => o.id === 'wd-edge-w:B->A');
  assert.equal(wAB?.text, '4');
  assert.equal(wBA?.text, '2');
  assert.ok(Math.hypot(wAB.x - wBA.x, wAB.y - wBA.y) > 20, 'Antiparallel weight pills must be separated');

  // Hovering A->B highlights ONLY A:B token, not B:A
  engine.hoveredRecordId = 'wd-edge-hit:A->B';
  const hoveredScene = engine.currentScene();
  assert.ok(hoveredScene.overlays.some(o => o.id === 'wd-tok-hl:A:B'));
  assert.equal(hoveredScene.overlays.some(o => o.id === 'wd-tok-hl:B:A'), false);

  // Cycle preset renders self-loop with weight pill
  const loopSnaps = wd.createModel(wd.createEmptyState('cycle')).showCurrent('Cycle');
  engine.hoveredRecordId = null;
  engine.enqueueOperation(loopSnaps, true);
  const loopScene = engine.currentScene();
  assert.equal(loopScene.connectors.find(c => c.id === 'wd-edge:A->A')?.route, 'selfLoop');
  assert.equal(loopScene.overlays.find(o => o.id === 'wd-edge-w:A->A')?.text, '5');

  // Export SVG in light and dark themes
  for (const mode of ['light', 'dark']) {
    engine.theme = AlgoStruct.core.CORE_THEMES[mode];
    const svg = engine.exportSvg();
    assert.ok(svg.includes('<svg'), `Expected SVG output in ${mode} theme`);
    assert.equal(svg.includes('NaN'), false, `SVG in ${mode} theme contains NaN`);
    assert.equal(svg.includes('[object Object]'), false, `SVG in ${mode} theme contains [object Object]`);
  }
});

test('weighteddigraph sources contain no hardcoded hex/rgb/hsl colors', () => {
  const dir = path.join(ROOT_DIR, 'apps/weighteddigraph');
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.js'));
  assert.equal(files.length, 5);
  for (const file of files) {
    const content = fs.readFileSync(path.join(dir, file), 'utf8');
    assert.equal(
      /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(content),
      false,
      `Found hardcoded color literal in apps/weighteddigraph/${file}`
    );
  }
});

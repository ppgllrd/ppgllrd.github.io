import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function loadKahnRuntime() {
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
    'shared/js/core/deepLink.js',
    'shared/js/ui/icons.js',
    'shared/js/ui/session.js',
    'shared/js/ui/chrome.js',
    'shared/js/appsCatalog.js',
    'shared/js/families/graphLayout.js',
    'shared/js/families/graphTraversalCommon.js',
    'apps/kahn/model.js',
    'apps/kahn/layout.js',
    'apps/kahn/adapter.js',
    'apps/kahn/descriptor.js',
    'apps/kahn/app.js'
  ];

  for (const rel of files) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    vm.runInContext(code, sandbox, { filename: rel });
  }
  return sandbox.AlgoStruct;
}

const plain = v => JSON.parse(JSON.stringify(v));

function assertValidTopoOrder(graph, order) {
  assert.equal(order.length, graph.nodes.length, 'Topological order must include every vertex');
  const pos = new Map();
  order.forEach((v, idx) => pos.set(v, idx));
  assert.equal(pos.size, graph.nodes.length, 'Vertices in topological order must be unique');
  for (const [u, v] of graph.edges) {
    assert.ok(pos.get(u) < pos.get(v), `Edge ${u} -> ${v} violates topological order ${order.join(',')}`);
  }
}

test('KahnModel computes valid topological orders on DAGs and detects cycles across Queue and Min-PQ', () => {
  const AlgoStruct = loadKahnRuntime();
  const domain = AlgoStruct.domains.kahn;

  const expected = [
    ['diamondDag', true],
    ['multiSource', true],
    ['twoComponents', true],
    ['empty', true],
    ['partialCycle', false],
    ['pureCycle', false]
  ];

  for (const mode of ['queue', 'pq']) {
    for (const [presetId, isDag] of expected) {
      const model = domain.createModel(domain.createEmptyState(presetId, mode));
      const scenes = model.runKahn();
      const st = model.getState();

      assert.equal(st.verdict, isDag, `${presetId} (${mode}) verdict mismatch`);
      assert.ok(scenes.length >= 2, `${presetId} (${mode}) should emit >= 2 scenes`);

      const graph = domain.getPreset(presetId);
      if (isDag) {
        assertValidTopoOrder(graph, st.order);
        assert.equal(st.blockedVertices.length, 0);
        assert.equal(st.consumedEdges.length, graph.edges.length);
      } else {
        assert.ok(st.order.length < graph.nodes.length, 'Cyclic graph must halt early');
        assert.ok(st.blockedVertices.length > 0, 'Cyclic graph must mark blocked vertices');
        assert.ok(st.blockedEdges.length > 0, 'Cyclic graph must mark blocked cycle edges');
      }

      const lastScene = scenes[scenes.length - 1];
      assert.equal(lastScene.activeLine, -1, 'Final resting scene clears pseudocode highlight');
      assert.equal(lastScene.activeEdge, null, 'Final resting scene clears activeEdge');
      assert.equal(lastScene.decrementFlash, null, 'Final resting scene clears decrementFlash');
    }
  }
});

test('Multi-Source DAG yields distinct valid topological orders in FIFO Queue vs lexicographical Min-PQ', () => {
  const AlgoStruct = loadKahnRuntime();
  const domain = AlgoStruct.domains.kahn;
  const graph = domain.getPreset('multiSource');

  const qModel = domain.createModel(domain.createEmptyState('multiSource', 'queue'));
  qModel.runKahn('queue');
  const qOrder = plain(qModel.getState().order);

  const pqModel = domain.createModel(domain.createEmptyState('multiSource', 'pq'));
  pqModel.runKahn('pq');
  const pqOrder = plain(pqModel.getState().order);

  assertValidTopoOrder(graph, qOrder);
  assertValidTopoOrder(graph, pqOrder);
  assert.notDeepEqual(qOrder, pqOrder, 'Queue (FIFO) and Min-PQ (Lex) should diverge on multiSource preset');
  assert.deepEqual(pqOrder.slice(0, 3), ['B', 'A', 'C'], 'Min-PQ must pop A before C once unlocked by B');
});

test('Partial cycle preset emits acyclic prefix {A, B, C} and isolates cyclic subgraph {D, E, F, G, H}', () => {
  const AlgoStruct = loadKahnRuntime();
  const domain = AlgoStruct.domains.kahn;

  const model = domain.createModel(domain.createEmptyState('partialCycle', 'queue'));
  model.runKahn();
  const st = plain(model.getState());

  assert.equal(st.verdict, false);
  assert.deepEqual(st.order, ['A', 'B', 'C']);
  assert.deepEqual(st.blockedVertices, ['D', 'E', 'F', 'G', 'H']);
  assert.ok(st.blockedEdges.some(([u, v]) => u === 'D' && v === 'E'));
  assert.ok(st.blockedEdges.some(([u, v]) => u === 'F' && v === 'D'));
});

test('buildRandomDirectedGraph yields well-formed directed graphs across deterministic seeds', () => {
  const AlgoStruct = loadKahnRuntime();
  const domain = AlgoStruct.domains.kahn;

  let seed = 42;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  for (let i = 0; i < 12; i++) {
    const g = domain.buildRandomDirectedGraph(rng);
    assert.ok(g.nodes.length >= 6 && g.nodes.length <= 8);
    assert.ok(g.edges.length >= 4);
    const model = domain.createModel(domain.createEmptyState('random', 'pq', g));
    model.runKahn();
    const st = model.getState();
    assert.equal(typeof st.verdict, 'boolean');
    if (st.verdict) {
      assertValidTopoOrder(g, st.order);
    } else {
      assert.ok(st.blockedVertices.length >= 3);
    }
  }
});

test('KahnSceneCompiler compiles borderless elements, always-visible Linearized DAG, dynamic Queue/PQ pseudocode, and clean blocked badges', () => {
  const AlgoStruct = loadKahnRuntime();
  const domain = AlgoStruct.domains.kahn;
  const plugin = AlgoStruct.getApp('kahn');
  const { CORE_THEMES } = AlgoStruct.core;

  // Pseudocode check: Queue vs Priority Queue & leading for each
  const qPseudo = domain.getKahnPseudocode('queue').map(ln => ln.tokens.map(t => t.v).join('')).join('\n');
  const pqPseudo = domain.getKahnPseudocode('pq').map(ln => ln.tokens.map(t => t.v).join('')).join('\n');
  assert.ok(qPseudo.includes('emptyQueue()') && qPseudo.includes('Q.dequeue()') && !qPseudo.includes('PriorityQueue'));
  assert.ok(pqPseudo.includes('emptyPriorityQueue()') && pqPseudo.includes('PQ.dequeueMin()') && !pqPseudo.includes('emptyQueue()'));
  assert.ok(qPseudo.startsWith('for each v ∈ V:') && !qPseudo.includes('∀'));

  const model = domain.createModel(domain.createEmptyState('partialCycle', 'pq'));
  const scenes = model.runKahn();
  const st = model.getState();
  const snaps = AlgoStruct.families.graphTraversal.createTraversalSnapshots(scenes, st);

  const viewConfigs = [
    { showPseudocode: true },
    { showPseudocode: false }
  ];

  for (const viewOpts of viewConfigs) {
    let prevResolved = null;
    const resolved = snaps.map(s => {
      const r = plugin.layoutEngine.resolve(s, viewOpts, prevResolved);
      prevResolved = r;
      return { ...s, resolved: r };
    });

    for (const themeName of ['light', 'dark', 'highContrast']) {
      const theme = CORE_THEMES[themeName];
      for (let i = 0; i + 1 < resolved.length; i++) {
        const frame = plugin.sceneCompiler.compile({
          snapA: resolved[i],
          snapB: resolved[i + 1],
          t: 0.5,
          rawMorphProgress: 0.5,
          playbackState: 'MORPH',
          theme,
          viewOpts,
          hoveredRecordId: null
        });
        assert.ok(frame.records.length >= 8, 'Must render all graph nodes');
        assert.ok(frame.backConnectors.length >= 8, 'Must render all directed edges');
        assert.ok(frame.overlays.length > 0);

        for (const rec of frame.records) {
          assert.equal(rec.stroke, theme.TRANSPARENT, `Circle record ${rec.id} must be borderless`);
          assert.equal(rec.lineWidth || 0, 0, `Circle record ${rec.id} must have lineWidth 0`);
        }
        for (const ov of frame.overlays) {
          if (ov.kind === 'fillRect') {
            assert.equal(ov.stroke ?? null, null, 'fillRect overlay must be borderless');
            assert.equal(ov.lineWidth || 0, 0, 'fillRect overlay must have lineWidth 0');
          }
        }
        if (resolved[i + 1].resolved.scene.order.length > 0) {
          assert.ok(frame.records.some(r => String(r.id).startsWith('kahn-lin-')), 'Linearized DAG must always be visible');
        }
      }

      // Idle initial waiting vertex uses pointer-cell cyan (NODE_PTR_BG)
      const idleFrame = plugin.sceneCompiler.compile({
        snapA: resolved[0],
        snapB: null,
        t: 1,
        rawMorphProgress: 1,
        playbackState: 'IDLE',
        theme,
        viewOpts,
        hoveredRecordId: null
      });
      const waitingC = idleFrame.records.find(r => r.id === 'kahn-node-C');
      assert.ok(waitingC);
      assert.equal(waitingC.fill, theme.NODE_PTR_BG, 'Waiting vertex must use pointer-cell cyan');

      // Final blocked resting frame must NOT put a red ring around blocked nodes or red-on-red badge fills
      const lastSnap = resolved[resolved.length - 1];
      const finalFrame = plugin.sceneCompiler.compile({
        snapA: lastSnap,
        snapB: null,
        t: 1,
        rawMorphProgress: 1,
        playbackState: 'IDLE',
        theme,
        viewOpts,
        hoveredRecordId: null
      });
      const blockedD = finalFrame.records.find(r => r.id === 'kahn-node-D');
      assert.ok(blockedD);
      assert.equal(blockedD.fill, theme.MISS_CELL_BG);
      assert.equal(blockedD.ringColor, null, 'Blocked node must not have a red ring around it');
    }
  }
});

test('Deep link parses ?preset=multiSource&container=pq&ops=run for Kahn', () => {
  const AlgoStruct = loadKahnRuntime();
  const parsed = AlgoStruct.core.deepLink.parseDeepLink('?preset=multiSource&container=pq&ops=run');
  assert.equal(parsed.preset, 'multiSource');
  assert.equal(parsed.config.container, 'pq');
  assert.equal(parsed.ops.length, 1);
  assert.equal(parsed.ops[0].normName, 'run');
});

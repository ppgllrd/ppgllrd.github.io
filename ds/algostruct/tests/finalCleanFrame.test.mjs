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
    width: 800,
    height: 600,
    style: {},
    parentElement: {
      clientWidth: 800,
      clientHeight: 600,
      getBoundingClientRect() {
        return { width: 800, height: 600, left: 0, top: 0 };
      }
    },
    getBoundingClientRect() {
      return { width: 800, height: 600, left: 0, top: 0 };
    },
    getContext() {
      return ctx;
    },
    addEventListener() {},
    removeEventListener() {}
  };
}

function makeEngine(opts = {}) {
  const AlgoStruct = loadAlgoStruct(['shared/js/core/SceneEngine.js']);
  globalThis.addEventListener = () => {};
  globalThis.removeEventListener = () => {};
  globalThis.requestAnimationFrame = () => 1;
  globalThis.cancelAnimationFrame = () => {};
  const { SceneEngine } = AlgoStruct.core;
  const statusUpdates = [];
  const canvas = makeMockCanvas();
  const engine = new SceneEngine(canvas, {
    layoutEngine: {
      baseMorphSpeed: 2,
      resolve(snap) {
        return {
          nodes: snap?.state?.nodes || [],
          bounds: { minX: 0, maxX: 100, minY: 0, maxY: 100, hasNodes: true }
        };
      },
      getBounds(resolved) {
        return resolved?.bounds || { minX: 0, maxX: 100, minY: 0, maxY: 100, hasNodes: true };
      }
    },
    sceneCompiler: {
      compile({ snapA }) {
        return {
          records: (snapA?.resolved?.nodes || []).map(n => ({
            id: String(n.id),
            interactive: true,
            shape: 'circle',
            x: n.x,
            y: n.y,
            r: 20,
            alpha: 1,
            fill: '#fff',
            stroke: '#000'
          })),
          pointers: [],
          connectors: [],
          overlays: []
        };
      }
    },
    cleanMetaTemplate: opts.cleanMetaTemplate,
    finalHoldPauseSec: opts.finalHoldPauseSec,
    callbacks: {
      onStatus(text) {
        statusUpdates.push(text);
      },
      onSnapshot() {},
      onState() {}
    }
  });
  engine.autoFit = Boolean(opts.autoFit);
  return { engine, statusUpdates };
}

test('enqueueOperation appends a clean resting frame when last snapshot meta is dirty', () => {
  const { engine } = makeEngine({ cleanMetaTemplate: { activeId: null, sequence: [] } });
  const state = { nodes: [{ id: 1, x: 50, y: 50 }] };

  engine.enqueueOperation([
    { state, meta: { activeId: null, sequence: [] }, text: 'Start', pause: 0.2 },
    { state, meta: { activeId: 1, sequence: ['1'] }, text: 'Found 1.', pause: 0.4 }
  ]);

  assert.equal(engine.snapshots.length, 3);
  assert.equal(engine.snapshots[2].meta.activeId, null);
  assert.deepEqual(engine.snapshots[2].meta.sequence, []);
  assert.equal(engine.snapshots[2].text, 'Found 1.');
  assert.equal(engine.snapshots[2].status, 'update');
  assert.equal(engine.snapshots[2].pause, 0);
});

test('enqueueOperation does not duplicate clean final frame or append on instant updates', () => {
  const { engine } = makeEngine({ cleanMetaTemplate: { activeId: null, resultRole: 'idle', resultTone: 'neutral' } });
  const state = { nodes: [{ id: 1, x: 50, y: 50 }] };

  engine.enqueueOperation([
    { state, meta: { activeId: 1, resultRole: 'idle', resultTone: 'neutral' }, text: 'Check 1.', pause: 0.2 },
    { state, meta: { activeId: null, resultRole: 'idle', resultTone: 'neutral' }, text: 'Done.', pause: 0 }
  ]);
  assert.equal(engine.snapshots.length, 2);

  engine.enqueueOperation(
    [{ state, meta: { activeId: 1, resultRole: 'hit', resultTone: 'ok' }, text: 'Instant', pause: 0 }],
    true
  );
  assert.equal(engine.snapshots.length, 1);
  assert.equal(engine.snapshots[0].meta.activeId, 1);
});

test('update holds penultimate dirty frame for finalHoldPauseSec before morphing to clean frame', () => {
  const { engine } = makeEngine({ cleanMetaTemplate: { activeId: null, sequence: [] }, finalHoldPauseSec: 1.6 });
  const state = { nodes: [{ id: 1, x: 50, y: 50 }] };
  engine.enqueueOperation([{ state, meta: { activeId: null, sequence: [] }, text: 'Ready.', pause: 0 }], true);

  engine.enqueueOperation([
    { state, meta: { activeId: null, sequence: [] }, text: 'Start', pause: 0.2 },
    { state, meta: { activeId: 1, sequence: ['1'] }, text: 'Found 1.', pause: 0.4 }
  ]);

  assert.equal(engine.state, 'MORPH');
  assert.equal(engine.currentSnapshotIndex, 0);

  // Finish morph from snap 0 -> snap 1 (dirty penultimate frame)
  engine.update(0.6);
  assert.equal(engine.state, 'WAITING');
  assert.equal(engine.currentSnapshotIndex, 0);
  assert.ok(Math.abs(engine.pauseTimer - 1.6) < 1e-6, `expected pauseTimer ~1.6, got ${engine.pauseTimer}`);

  // Scaled by speedMultiplier
  engine.speedMultiplier = 2;
  engine.enqueueOperation([
    { state, meta: { activeId: null, sequence: [] }, text: 'Start', pause: 0.2 },
    { state, meta: { activeId: 1, sequence: ['1'] }, text: 'Found 1.', pause: 2.4 }
  ]);
  engine.update(0.3);
  assert.equal(engine.state, 'WAITING');
  // Explicit pause 2.4s > finalHoldPauseSec 1.6s, divided by speedMultiplier 2 => 1.2s
  assert.ok(Math.abs(engine.pauseTimer - 1.2) < 1e-6, `expected pauseTimer ~1.2, got ${engine.pauseTimer}`);
});

test('update does not add extra hold delay when penultimate frame is already clean', () => {
  const { engine } = makeEngine({ cleanMetaTemplate: { activeId: null }, finalHoldPauseSec: 1.6 });
  const state = { nodes: [{ id: 1, x: 50, y: 50 }] };
  engine.enqueueOperation([{ state, meta: { activeId: null }, text: 'Ready.', pause: 0 }], true);

  engine.enqueueOperation([
    { state, meta: { activeId: 1 }, text: 'Start', pause: 0.2 },
    { state, meta: { activeId: null }, text: 'Clean 1', pause: 0.3 },
    { state, meta: { activeId: null }, text: 'Clean 2', pause: 0 }
  ]);

  engine.update(0.6);
  assert.equal(engine.state, 'WAITING');
  assert.ok(Math.abs(engine.pauseTimer - 0.3) < 1e-6, `expected pauseTimer ~0.3, got ${engine.pauseTimer}`);
});

test('1-frame dirty highlight holds finalHoldPauseSec before morphing into auto-appended clean frame', () => {
  const state = { nodes: [{ id: 1, x: 50, y: 50 }] };

  // Without autoFit (already populated)
  const { engine } = makeEngine({ cleanMetaTemplate: { activeId: null }, finalHoldPauseSec: 1.6, autoFit: false });
  engine.enqueueOperation([{ state, meta: { activeId: null }, text: 'Ready.', pause: 0 }], true);
  engine.enqueueOperation([{ state, meta: { activeId: 1 }, text: 'Found 1.', pause: 0 }]);

  assert.equal(engine.snapshots.length, 2);
  assert.equal(engine.state, 'WAITING');
  assert.equal(engine.currentSnapshotIndex, 0);
  assert.equal(engine.morphProgress, 0);
  assert.ok(Math.abs(engine.pauseTimer - 1.6) < 1e-6);

  // Expire the wait -> should morph to frame 1 (NOT jump straight to IDLE)
  engine.update(1.7);
  assert.equal(engine.state, 'MORPH');
  assert.equal(engine.currentSnapshotIndex, 0);

  // Finish morph -> IDLE on clean frame 1
  engine.update(0.6);
  assert.equal(engine.state, 'IDLE');
  assert.equal(engine.currentSnapshotIndex, 1);
  assert.equal(engine.snapshots[1].meta.activeId, null);

  // With autoFit: holds after CAMERA settles
  const { engine: autoEngine } = makeEngine({ cleanMetaTemplate: { activeId: null }, finalHoldPauseSec: 1.6, autoFit: true });
  autoEngine.enqueueOperation([{ state, meta: { activeId: 1 }, text: 'Found 1.', pause: 0 }]);
  assert.equal(autoEngine.state, 'CAMERA');
  autoEngine.camera.scale = autoEngine.camera.targetScale;
  autoEngine.camera.x = autoEngine.camera.targetX;
  autoEngine.camera.y = autoEngine.camera.targetY;
  autoEngine.update(0.016);
  assert.equal(autoEngine.state, 'WAITING');
  assert.equal(autoEngine.morphProgress, 0);
  assert.ok(Math.abs(autoEngine.pauseTimer - 1.6) < 1e-6);
});

test('chrome STRUCTURAL_META_KEYS preserves structural/graph-algorithm apps and cleans transient-meta apps', () => {
  const chromeSrc = fs.readFileSync(path.join(ROOT_DIR, 'shared/js/ui/chrome.js'), 'utf8');
  const match = chromeSrc.match(/const STRUCTURAL_META_KEYS = new Set\(\[([\s\S]*?)\]\);/);
  assert.ok(match, 'STRUCTURAL_META_KEYS should exist in chrome.js');
  const structuralKeys = new Set([...match[1].matchAll(/'([^']+)'/g)].map(m => m[1]));

  const expectedCleanable = [
    'heap', 'leftist', 'maxiphobic', 'skewheap', 'pairingheap',
    'bst', 'avl', 'avldictionary', 'avlbag', 'rbtree', 'treap', 'splaytree', 'twothreetree', 'bplustree',
    'trie', 'patriciatrie', 'skiplist', 'segmenttree', 'quadtree',
    'separatechaininggeneric', 'separatechainingdictionary', 'separatechainingset', 'separatechainingbag', 'linearprobing', 'linearprobingtombstones', 'linearprobingdictionary', 'linearprobingset', 'linearprobingbag', 'robinhood',
    'undirectedgraph', 'directedgraph', 'weightedgraph', 'weighteddigraph', 'matrixcompactgraph', 'unionfind', 'bitset', 'unrolledlinkedlist'
  ];
  const expectedGraphAlgo = [
    'dft', 'bft', 'dijkstra', 'prim', 'kruskal', 'isforest', 'bicolor', 'findcycle', 'kahn'
  ];

  // Verify weightedgraph's clean template fields do not collide with structuralKeys
  assert.equal(structuralKeys.has('resultRole'), false);
  assert.equal(structuralKeys.has('resultTone'), false);

  const AlgoStruct = loadAlgoStruct();
  const catalogIds = new Set(AlgoStruct.CATALOG.map(a => a.id));
  for (const id of [...expectedCleanable, ...expectedGraphAlgo]) {
    assert.ok(catalogIds.has(id), `Expected app ${id} in catalog`);
  }

  for (const id of ['distances', 'visited', 'colorOf', 'mstEdges', 'verdict', 'nodes', 'cells', 'slots', 'entries']) {
    assert.ok(structuralKeys.has(id), `Expected structural key ${id}`);
  }
});

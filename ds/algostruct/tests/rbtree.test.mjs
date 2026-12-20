import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function loadRuntime() {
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
    'apps/rbtree/model.js',
    'apps/rbtree/layout.js',
    'apps/rbtree/adapter.js',
    'apps/rbtree/descriptor.js',
    'apps/rbtree/app.js'
  ];

  for (const rel of files) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    vm.runInContext(code, sandbox, { filename: rel });
  }
  return sandbox.AlgoStruct;
}

const plain = v => JSON.parse(JSON.stringify(v));

function makeRec(AlgoStruct, t) {
  return new AlgoStruct.core.TraceRecorder(t.root, AlgoStruct.domains.rbtree.emptyRBMeta());
}

test('rbtree model: all insert cases (recolor, LL, RR, LR, RL) and duplicate update behavior', () => {
  const AlgoStruct = loadRuntime();
  const rb = AlgoStruct.domains.rbtree;
  const silent = { emit() {} };

  // Case 1: Red Uncle Recolor
  {
    const t = new rb.RBTree(null);
    for (const v of [20, 10, 30]) t.insert(v, silent);
    const rec = makeRec(AlgoStruct, t);
    t.insert(5, rec);
    assert.equal(rb.TreeUtils.validate(t.root).valid, true);
    assert.ok(rec.snapshots.some(s => (s.meta?.recolorIds || []).length >= 3), 'Red uncle should emit recolor step');
    assert.equal(t.root.color, 'B');
    assert.equal(t.root.left.color, 'B');
    assert.equal(t.root.right.color, 'B');
    assert.equal(t.root.left.left.color, 'R');
  }

  // Case 3: LL -> Right Rotation (CW)
  {
    const t = new rb.RBTree(null);
    for (const v of [30, 20]) t.insert(v, silent);
    const rec = makeRec(AlgoStruct, t);
    t.insert(10, rec);
    assert.equal(rb.TreeUtils.validate(t.root).valid, true);
    assert.equal(t.root.value, 20);
    assert.ok(rec.snapshots.some(s => s.meta?.rotation?.dir === 'CW'), 'LL should emit CW rotation');
  }

  // Case 3: RR -> Left Rotation (CCW)
  {
    const t = new rb.RBTree(null);
    for (const v of [10, 20]) t.insert(v, silent);
    const rec = makeRec(AlgoStruct, t);
    t.insert(30, rec);
    assert.equal(rb.TreeUtils.validate(t.root).valid, true);
    assert.equal(t.root.value, 20);
    assert.ok(rec.snapshots.some(s => s.meta?.rotation?.dir === 'CCW'), 'RR should emit CCW rotation');
  }

  // Case 2+3: LR -> CCW then CW
  {
    const t = new rb.RBTree(null);
    for (const v of [30, 10]) t.insert(v, silent);
    const rec = makeRec(AlgoStruct, t);
    t.insert(20, rec);
    assert.equal(rb.TreeUtils.validate(t.root).valid, true);
    assert.equal(t.root.value, 20);
    const dirs = rec.snapshots.filter(s => s.meta?.rotation).map(s => s.meta.rotation.dir);
    assert.deepEqual(plain(dirs), ['CCW', 'CW']);
  }

  // Case 2+3: RL -> CW then CCW
  {
    const t = new rb.RBTree(null);
    for (const v of [10, 30]) t.insert(v, silent);
    const rec = makeRec(AlgoStruct, t);
    t.insert(20, rec);
    assert.equal(rb.TreeUtils.validate(t.root).valid, true);
    assert.equal(t.root.value, 20);
    const dirs = rec.snapshots.filter(s => s.meta?.rotation).map(s => s.meta.rotation.dir);
    assert.deepEqual(plain(dirs), ['CW', 'CCW']);
  }

  // Duplicate insert is an UPDATE (in-place overwrite, preserves node id, color, count)
  {
    const t = new rb.RBTree(null);
    for (const v of [20, 10, 30]) t.insert(v, silent);
    const origId = t.root.left.id;
    const origColor = t.root.left.color;
    const origCount = rb.TreeUtils.getCount(t.root);
    const rec = makeRec(AlgoStruct, t);
    assert.equal(t.insert(10, rec), true, 'duplicate insert must return true as an update');
    assert.equal(rb.TreeUtils.getCount(t.root), origCount);
    assert.equal(t.root.left.id, origId);
    assert.equal(t.root.left.color, origColor);
    assert.ok(rec.snapshots.some(s => /Updated 10 in place/i.test(s.text)), 'should emit update message');
    assert.ok(rec.snapshots.some(s => s.meta?.highlights?.get(origId) === 'NEW'), 'should pulse NEW on updated node');
    assert.equal(rb.TreeUtils.validate(t.root).valid, true);
  }
});

test('rbtree model: delete fixup, successor replacement, and invariant stress test (sorted + pseudo-random)', () => {
  const AlgoStruct = loadRuntime();
  const rb = AlgoStruct.domains.rbtree;
  const silent = { emit() {} };

  // Demo delete fixup: [20, 10, 30, 40] delete 10 (black leaf -> Double-Black Case 4)
  {
    const t = new rb.RBTree(null);
    for (const v of [20, 10, 30, 40]) t.insert(v, silent);
    const rec = makeRec(AlgoStruct, t);
    assert.equal(t.delete(10, rec), true);
    const v = rb.TreeUtils.validate(t.root);
    assert.equal(v.valid, true, v.errors.join('; '));
    assert.ok(rec.snapshots.some(s => s.meta?.doubleBlackNull), 'delete black leaf should emit doubleBlackNull');
    assert.ok(rec.snapshots.some(s => s.meta?.rotation?.dir === 'CCW'), 'Case 4 should left-rotate parent');
    assert.equal(rb.TreeUtils.getCount(t.root), 3);
  }

  // Delete missing value returns false
  {
    const t = new rb.RBTree(null);
    for (const v of [20, 10, 30]) t.insert(v, silent);
    const rec = makeRec(AlgoStruct, t);
    assert.equal(t.delete(999, rec), false);
    assert.equal(rb.TreeUtils.getCount(t.root), 3);
  }

  // Delete 2-child node keeps search tree immutable, emits transfer arrow, preserves invariants
  {
    const t = new rb.RBTree(null);
    for (const v of [20, 10, 30, 5, 15, 25, 35, 12]) t.insert(v, silent);
    const initialJson = JSON.stringify(t.root);
    const rec = makeRec(AlgoStruct, t);
    assert.equal(t.delete(20, rec), true);
    const searchSnaps = rec.snapshots.filter(s => s.meta?.floating);
    for (const s of searchSnaps) {
      assert.equal(JSON.stringify(s.state), initialJson, 'search phase must not mutate tree');
    }
    assert.ok(rec.snapshots.some(s => (s.meta?.arrows || []).length > 0), 'two-child delete must emit replacement arrow');
    assert.ok(rec.snapshots.some(s => s.meta?.transfer), 'two-child delete must emit transfer animation');
    const v = rb.TreeUtils.validate(t.root);
    assert.equal(v.valid, true, v.errors.join('; '));
    assert.equal(rb.TreeUtils.getTraversals(t.root).inorder.includes(20), false);
  }

  // Stress test: ascending sorted inserts & deterministic pseudo-random inserts + full deletions
  {
    const t = new rb.RBTree(null);
    for (let i = 1; i <= 40; i++) {
      t.insert(i, silent);
      const v = rb.TreeUtils.validate(t.root);
      assert.equal(v.valid, true, `Insert ${i} violated RB invariants: ${v.errors.join('; ')}`);
    }
    // Verify logarithmic height bound: h <= 2 * log2(n + 1)
    assert.ok(rb.TreeUtils.getHeight(t.root) <= Math.ceil(2 * Math.log2(41)) + 1);

    // Pseudo-random permutation delete order
    let seed = 1337;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    const vals = Array.from({ length: 40 }, (_, i) => i + 1);
    for (let i = vals.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [vals[i], vals[j]] = [vals[j], vals[i]];
    }
    for (const x of vals) {
      assert.equal(t.delete(x, silent), true);
      const v = rb.TreeUtils.validate(t.root);
      assert.equal(v.valid, true, `Delete ${x} violated RB invariants: ${v.errors.join('; ')}`);
    }
    assert.equal(t.root, null);
  }
});

test('rbtree model: search, findMin, findMax, and inOrderTraversal', () => {
  const AlgoStruct = loadRuntime();
  const rb = AlgoStruct.domains.rbtree;
  const silent = { emit() {} };
  const t = new rb.RBTree(null);
  for (const v of [20, 10, 30, 5, 15, 25, 35, 12]) t.insert(v, silent);

  const recS = makeRec(AlgoStruct, t);
  assert.equal(t.search(12, recS), true);
  assert.equal(t.search(99, recS), false);

  const recMin = makeRec(AlgoStruct, t);
  assert.equal(t.findMin(recMin), 5);

  const recMax = makeRec(AlgoStruct, t);
  assert.equal(t.findMax(recMax), 35);

  const recIn = makeRec(AlgoStruct, t);
  const seq = t.inOrderTraversal(recIn);
  assert.deepEqual(plain(seq), [5, 10, 12, 15, 20, 25, 30, 35]);
  assert.ok(recIn.snapshots.some(s => (s.meta?.sequence || []).length === 8));
});

test('rbtree scene compiler: circle/struct view, level guides, R/B & BH badges, nulls, rotation arrow, DB badge, light/dark', () => {
  const AlgoStruct = loadRuntime();
  const rb = AlgoStruct.domains.rbtree;
  const app = AlgoStruct.getApp('rbtree');
  assert.ok(app, 'rbtree app must be registered');

  const { state } = app.buildInitial();
  assert.equal(rb.TreeUtils.validate(state).valid, true);

  const t = new rb.RBTree(state);
  const recIn = makeRec(AlgoStruct, t);
  t.inOrderTraversal(recIn);
  const ribbonSnap = recIn.snapshots.find(s => (s.meta?.sequence || []).length >= 4);

  const circleOpts = { showColorBadges: true, showBlackHeight: true, showNulls: true, structView: false };
  const structOpts = { showColorBadges: true, showBlackHeight: true, showNulls: true, structView: true };
  const resCircle = app.layoutEngine.resolve(ribbonSnap, circleOpts);
  const resStruct = app.layoutEngine.resolve(ribbonSnap, structOpts);

  for (const mode of ['light', 'dark']) {
    const theme = AlgoStruct.core.CORE_THEMES[mode];
    const sceneC = app.sceneCompiler.compile({
      snapA: { ...ribbonSnap, resolved: resCircle },
      snapB: null,
      t: 1,
      theme,
      viewOpts: circleOpts
    });

    assert.ok(sceneC.guides.some(g => g.label === 'L0'), 'circle view should emit L0 guide');
    assert.ok(sceneC.records.some(r => r.id === `node:${state.id}`), 'root node record should render');
    assert.ok(sceneC.screenOverlays.some(o => o.kind === 'sequenceRibbon'), 'sequenceRibbon should render');
    const rootRec = sceneC.records.find(r => r.id === `node:${state.id}`);
    assert.equal(rootRec.badges.length, 2, 'should render both R/B and BH badges when both enabled');
    assert.equal(rootRec.badges[0].text, 'B', 'root badge must be B');

    const sceneS = app.sceneCompiler.compile({
      snapA: { ...ribbonSnap, resolved: resStruct },
      snapB: null,
      t: 1,
      theme,
      viewOpts: structOpts
    });
    assert.ok(sceneS.pointers.some(p => p.id === 'ptr:root'), 'struct view must render root pointer');
    assert.ok(sceneS.connectors.length >= 7, 'struct view must render child connectors');
    assert.ok(sceneS.guides.some(g => g.label === 'L0'), 'struct view must render L0 guide');
  }

  // Rotation arrow + MORPH interpolation check
  const tRot = new rb.RBTree(null);
  const silent = { emit() {} };
  for (const v of [30, 20]) tRot.insert(v, silent);
  const recRot = makeRec(AlgoStruct, tRot);
  tRot.insert(10, recRot);
  const rotIdx = recRot.snapshots.findIndex(s => s.meta?.rotation);
  assert.ok(rotIdx >= 0 && rotIdx < recRot.snapshots.length - 1);
  const sA = recRot.snapshots[rotIdx];
  const sB = recRot.snapshots[rotIdx + 1];
  const rotScene = app.sceneCompiler.compile({
    snapA: { ...sA, resolved: app.layoutEngine.resolve(sA, circleOpts) },
    snapB: { ...sB, resolved: app.layoutEngine.resolve(sB, circleOpts) },
    t: 0.4,
    rawMorphProgress: 0.4,
    playbackState: 'MORPH',
    theme: AlgoStruct.core.CORE_THEMES.light,
    viewOpts: circleOpts
  });
  for (const r of rotScene.records) {
    assert.ok(Number.isFinite(r.x) && Number.isFinite(r.y), `interpolated record ${r.id} must be finite`);
  }

  // Zero hardcoded colors in apps/rbtree/*.js
  const dir = path.join(ROOT, 'apps', 'rbtree');
  for (const f of fs.readdirSync(dir).filter(n => n.endsWith('.js'))) {
    const src = fs.readFileSync(path.join(dir, f), 'utf8');
    assert.equal(/#[0-9a-fA-F]{3,8}\b/.test(src), false, `${f} must not hardcode hex colors`);
    assert.equal(/\brgba?\s*\(/.test(src), false, `${f} must not hardcode rgb/rgba colors`);
  }
});

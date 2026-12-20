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
    'apps/treap/model.js',
    'apps/treap/layout.js',
    'apps/treap/adapter.js',
    'apps/treap/descriptor.js',
    'apps/treap/app.js'
  ];

  for (const rel of files) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    vm.runInContext(code, sandbox, { filename: rel });
  }
  return sandbox.AlgoStruct;
}

function makeRec(AlgoStruct, root) {
  const t = AlgoStruct.domains.treap;
  return new AlgoStruct.core.TraceRecorder(root, t.emptyTreapMeta());
}

test('treap model: BST + Min-Heap invariants, bubble-up rotations, duplicate updates, and explicit priority re-heap', () => {
  const AlgoStruct = loadRuntime();
  const tr = AlgoStruct.domains.treap;
  const silent = { emit() {} };

  const tree = new tr.Treap(null);
  tree.insert(30, silent, '', 20);
  tree.insert(20, silent, '', 35);
  tree.insert(40, silent, '', 50);
  assert.equal(tree.root.value, 30);
  assert.equal(tr.TreeUtils.validate(tree.root).valid, true);

  // Inserting 10 with priority 5 must bubble up via two Right Rotations to become root
  const recRot = makeRec(AlgoStruct, tree.root);
  const res = tree.insert(10, recRot, '', 5);
  assert.equal(res.updated, false);
  assert.equal(tree.root.value, 10);
  assert.equal(tree.root.priority, 5);
  assert.equal(tr.TreeUtils.validate(tree.root).valid, true);
  assert.ok(recRot.snapshots.filter(s => s.meta?.rotation?.dir === 'CW').length >= 2);

  // Duplicate insert with auto priority preserves existing priority & structure
  const prevPrio = tree.root.priority;
  const recUpdAuto = makeRec(AlgoStruct, tree.root);
  const updAuto = tree.insert(10, recUpdAuto, '', null);
  assert.equal(updAuto.updated, true);
  assert.equal(tree.root.priority, prevPrio);
  assert.equal(tr.TreeUtils.getCount(tree.root), 4);

  // Duplicate insert with explicit larger priority sifts down via rotations
  const recUpdDown = makeRec(AlgoStruct, tree.root);
  tree.insert(10, recUpdDown, '', 90);
  assert.equal(tree.root.value, 30);
  assert.equal(tr.TreeUtils.validate(tree.root).valid, true);
  assert.ok(recUpdDown.snapshots.some(s => s.meta?.rotation));
});

test('treap model: rotate-down deletion, search, min, max, inorder, and stress invariants', () => {
  const AlgoStruct = loadRuntime();
  const tr = AlgoStruct.domains.treap;
  const silent = { emit() {} };

  const tree = new tr.Treap(null);
  const pairs = [
    [30, 10],
    [15, 25],
    [45, 18],
    [10, 50],
    [20, 40],
    [40, 35],
    [55, 48]
  ];
  for (const [v, p] of pairs) tree.insert(v, silent, '', p);

  // Delete root 30: must promote smaller child 45 (p=18 < 25) via Left Rotation
  const recDel = makeRec(AlgoStruct, tree.root);
  assert.equal(tree.delete(30, recDel), true);
  assert.equal(tree.root.value, 45);
  assert.equal(tr.TreeUtils.getCount(tree.root), 6);
  assert.equal(tr.TreeUtils.validate(tree.root).valid, true);
  assert.ok(recDel.snapshots.some(s => s.meta?.rotation?.dir === 'CCW'));

  // Missing delete returns false
  assert.equal(tree.delete(999, silent), false);

  // Search, min, max, inorder
  assert.ok(tree.search(20, makeRec(AlgoStruct, tree.root)) !== null);
  assert.equal(tree.search(999, makeRec(AlgoStruct, tree.root)), null);
  assert.equal(tree.findMin(makeRec(AlgoStruct, tree.root)), 10);
  assert.equal(tree.findMax(makeRec(AlgoStruct, tree.root)), 55);
  const seq = tree.inOrderTraversal(makeRec(AlgoStruct, tree.root));
  assert.deepEqual([...seq], [10, 15, 20, 40, 45, 55]);

  // Stress test with 25 random inserts and 12 deletes
  const stress = new tr.Treap(null);
  let seed = 1337;
  const nextRand = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed % 100;
  };
  const keys = [];
  for (let i = 0; i < 25; i++) {
    const k = nextRand();
    keys.push(k);
    stress.insert(k, silent);
    assert.equal(tr.TreeUtils.validate(stress.root).valid, true);
  }
  for (const k of keys.slice(0, 12)) {
    stress.delete(k, silent);
    assert.equal(tr.TreeUtils.validate(stress.root).valid, true);
  }
});

test('treap scene compiler: circle & struct views, rotation arrows, interpolation, light/dark, zero hardcoded colors', () => {
  const AlgoStruct = loadRuntime();
  const tr = AlgoStruct.domains.treap;
  const app = AlgoStruct.getApp('treap');
  assert.ok(app, 'treap app must be registered');

  const init = app.buildInitial();
  assert.ok(init.state && tr.TreeUtils.validate(init.state).valid);

  const tree = new tr.Treap(init.state);
  const recIns = makeRec(AlgoStruct, tree.root);
  tree.insert(5, recIns, '', 1); // rotates all the way up

  const circleOpts = { showPriority: true, showHeight: true, showNulls: true, structView: false };
  const structOpts = { showPriority: true, showHeight: true, showNulls: true, structView: true };

  for (const mode of ['light', 'dark']) {
    const theme = AlgoStruct.core.CORE_THEMES[mode];
    for (const opts of [circleOpts, structOpts]) {
      for (const snap of recIns.snapshots) {
        const resolved = app.layoutEngine.resolve(snap, opts);
        const scene = app.sceneCompiler.compile({
          snapA: { ...snap, resolved },
          snapB: null,
          t: 1,
          theme,
          viewOpts: opts
        });
        for (const r of scene.records) {
          assert.ok(Number.isFinite(r.x) && Number.isFinite(r.y), `record ${r.id} must be finite`);
        }
        if (!opts.structView) {
          const defaultCircle = scene.records.find(r => r.shape === 'circle' && r.fill === theme.NODE_VAL_BG);
          if (defaultCircle) {
            assert.equal(defaultCircle.stroke, defaultCircle.fill, 'default treap circle node must be borderless');
            assert.equal(defaultCircle.lineWidth, 0, 'default treap circle node lineWidth must be 0');
            const prioBadge = (defaultCircle.badges || [])[0];
            assert.equal(prioBadge.fill, theme.BADGE_BG, 'priority badge fill must match AVL height badge');
            assert.equal(prioBadge.stroke, theme.PTR_BLUE, 'priority badge stroke must be PTR_BLUE');
            assert.equal(prioBadge.textColor, theme.PTR_BLUE, 'priority badge text must be PTR_BLUE');
          }
        }
      }
    }
  }

  // Mid-interpolation frames across rotations
  for (let i = 0; i < recIns.snapshots.length - 1; i++) {
    const a = recIns.snapshots[i];
    const b = recIns.snapshots[i + 1];
    const compiled = app.sceneCompiler.compile({
      snapA: { ...a, resolved: app.layoutEngine.resolve(a, circleOpts) },
      snapB: { ...b, resolved: app.layoutEngine.resolve(b, circleOpts) },
      t: 0.5,
      theme: AlgoStruct.core.CORE_THEMES.light,
      viewOpts: circleOpts
    });
    for (const r of compiled.records) {
      assert.ok(Number.isFinite(r.x) && Number.isFinite(r.y), `interpolated record ${r.id} must be finite`);
    }
  }

  // Zero hardcoded colors
  const dir = path.join(ROOT, 'apps', 'treap');
  for (const f of fs.readdirSync(dir).filter(n => n.endsWith('.js'))) {
    const src = fs.readFileSync(path.join(dir, f), 'utf8');
    assert.equal(/#[0-9a-fA-F]{3,8}\b/.test(src), false, `${f} must not hardcode hex colors`);
    assert.equal(/\brgba?\s*\(/.test(src), false, `${f} must not hardcode rgb/rgba colors`);
  }
});

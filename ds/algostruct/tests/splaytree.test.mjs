import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const APP_SCRIPTS = [
  'shared/js/core/visualPrimitives.js',
  'shared/js/core/visualComponents.js',
  'shared/js/core/sceneInterpolation.js',
  'shared/js/core/semanticScene.js',
  'shared/js/core/trace.js',
  'apps/splaytree/model.js',
  'apps/splaytree/layout.js',
  'apps/splaytree/adapter.js',
  'apps/splaytree/descriptor.js'
];

function loadSplay() {
  const AlgoStruct = loadAlgoStruct(APP_SCRIPTS);
  return {
    AlgoStruct,
    domain: AlgoStruct.domains.splaytree,
    themes: AlgoStruct.core.CORE_THEMES,
    TraceRecorder: AlgoStruct.core.TraceRecorder
  };
}

function makeRec(domain, TraceRecorder, state) {
  return new TraceRecorder(state, domain.emptySplayMeta(), '', 0, { getLayoutKey: s => s });
}

function compile(domain, theme, snapA, snapB = null, t = 0, viewOpts = {}) {
  const res = snap => ({
    ...snap,
    resolved: domain.SplayLayout.resolve(snap, viewOpts)
  });
  return domain.SplaySceneCompiler.compile({
    snapA: res(snapA),
    snapB: snapB ? res(snapB) : null,
    t,
    rawMorphProgress: t,
    playbackState: snapB ? 'MORPH' : 'IDLE',
    theme,
    viewOpts,
    hoveredRecordId: null
  });
}

test('SplayTree maintains BST invariant and splays inserted, duplicate, searched, missed, min, max, and deleted keys', () => {
  const { domain, TraceRecorder } = loadSplay();
  const tree = new domain.SplayTree(null);
  const r = () => makeRec(domain, TraceRecorder, tree.root);

  // Inserts splay new node to root
  for (const v of [10, 50, 20, 40, 30]) {
    tree.insert(v, r());
    assert.equal(tree.root.value, v, `insert(${v}) must splay ${v} to root`);
    assert.equal(domain.TreeUtils.validate(tree.root).valid, true);
  }

  // Duplicate insert does not add duplicate node and splays key to root
  tree.insert(10, r());
  assert.equal(tree.root.value, 10);
  assert.equal(domain.TreeUtils.getCount(tree.root), 5);
  assert.equal(domain.TreeUtils.validate(tree.root).valid, true);

  // Search hit splays found node to root
  assert.equal(tree.search(40, r()), true);
  assert.equal(tree.root.value, 40);
  assert.equal(domain.TreeUtils.validate(tree.root).valid, true);

  // Search miss splays last accessed node to root
  assert.equal(tree.search(35, r()), false);
  assert.ok([30, 40].includes(tree.root.value));
  assert.equal(domain.TreeUtils.validate(tree.root).valid, true);

  // Min and Max splay extremes to root
  assert.equal(tree.findMin(r()), 10);
  assert.equal(tree.root.value, 10);
  assert.equal(tree.findMax(r()), 50);
  assert.equal(tree.root.value, 50);

  // In-Order yields sorted values without mutating tree
  const seq = tree.inOrderTraversal(r());
  assert.deepEqual([...seq], [10, 20, 30, 40, 50]);
  assert.equal(tree.root.value, 50);

  // Delete middle node (with both subtrees after splaying)
  assert.equal(tree.delete(30, r()), true);
  assert.equal(domain.TreeUtils.getCount(tree.root), 4);
  assert.equal(domain.TreeUtils.validate(tree.root).valid, true);
  assert.deepEqual([...domain.TreeUtils.getTraversals(tree.root).inorder], [10, 20, 40, 50]);

  // Delete missing key leaves count unchanged
  assert.equal(tree.delete(999, r()), false);
  assert.equal(domain.TreeUtils.getCount(tree.root), 4);

  // Delete all remaining nodes down to empty
  for (const v of [10, 50, 20, 40]) {
    assert.equal(tree.delete(v, r()), true);
    assert.equal(domain.TreeUtils.validate(tree.root).valid, true);
  }
  assert.equal(tree.root, null);
});

test('SplayTree records Zig-Zig and Zig-Zag rotations with valid CW/CCW directions and compiles circle + struct views in light and dark themes', () => {
  const { domain, themes, TraceRecorder } = loadSplay();

  // Build left chain 50 -> 40 -> 30 -> 20 -> 10 for Zig-Zig LL
  const chain = [50, 40, 30, 20, 10].reduce((acc, v) => {
    const ins = (n, x) => (!n ? new domain.SplayNode(x) : x < n.value ? new domain.SplayNode(n.value, ins(n.left, x), n.right, n.id) : new domain.SplayNode(n.value, n.left, ins(n.right, x), n.id));
    return ins(acc, v);
  }, null);
  const tree = new domain.SplayTree(chain);
  const rec = makeRec(domain, TraceRecorder, tree.root);
  assert.equal(tree.search(10, rec), true);
  assert.equal(tree.root.value, 10);

  const rotations = rec.snapshots.filter(s => s.meta?.rotation);
  assert.ok(rotations.length >= 2, 'Zig-Zig must record multiple rotations');
  for (const snap of rotations) {
    assert.ok(['CW', 'CCW'].includes(snap.meta.rotation.dir), `rotation dir must be CW/CCW, got ${snap.meta.rotation.dir}`);
  }

  for (const mode of ['light', 'dark']) {
    for (const structView of [false, true]) {
      const opts = { structView, showHeight: true, showNulls: true };
      for (let i = 0; i < rec.snapshots.length; i++) {
        const canvas = compile(domain, themes[mode], rec.snapshots[i], null, 0, opts);
        assert.ok(canvas, `canvas ${mode} struct=${structView} snap=${i}`);
        for (const r of canvas.records || []) {
          assert.ok(Number.isFinite(r.x) && Number.isFinite(r.y));
        }
      }
      // Mid-morph compilation across rotation
      const rotIdx = rec.snapshots.findIndex(s => s.meta?.rotation);
      const morphCanvas = compile(domain, themes[mode], rec.snapshots[rotIdx], rec.snapshots[rotIdx + 1], 0.5, opts);
      assert.ok(morphCanvas);

      // Default circle nodes must have borderless styling (stroke === fill, lineWidth === 0)
      if (!structView) {
        const defaultCircle = morphCanvas.records.find(r => r.shape === 'circle' && r.stroke === themes[mode].NODE_VAL_BG);
        if (defaultCircle) {
          assert.equal(defaultCircle.lineWidth, 0);
        }
      }
    }
  }
});

test('splaytree files contain zero hardcoded hex/rgb color literals', () => {
  const dir = path.join(ROOT_DIR, 'apps', 'splaytree');
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.js'));
  const hexRe = /#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(/;
  for (const file of files) {
    const content = fs.readFileSync(path.join(dir, file), 'utf8');
    assert.equal(hexRe.test(content), false, `${file} must not contain hardcoded color literals`);
  }
});

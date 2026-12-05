import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const runtime = loadAlgoStruct([
  'shared/js/core/visualPrimitives.js',
  'shared/js/core/visualComponents.js',
  'shared/js/core/semanticScene.js',
  'shared/js/core/trace.js',
  'shared/js/ui/chrome.js',
  'apps/avldictionary/model.js',
  'apps/avldictionary/layout.js',
  'apps/avldictionary/adapter.js',
  'apps/avldictionary/descriptor.js',
  'apps/avldictionary/app.js'
]);

const { AVLDictionary, TreeUtils, emptyAVLDictMeta, AVLDictLayout, AVLDictSceneCompiler } =
  runtime.domains.avldictionary;
const { TraceRecorder, CORE_THEMES } = runtime.core;

const mkRecorder = state =>
  new TraceRecorder(state, emptyAVLDictMeta(), '', 0, { getLayoutKey: s => s });

function assertAVLInvariant(node) {
  if (!node) return 0;
  const lh = assertAVLInvariant(node.left);
  const rh = assertAVLInvariant(node.right);
  assert.equal(node.height, 1 + Math.max(lh, rh));
  assert.ok(Math.abs(lh - rh) <= 1, `Unbalanced node ${node.key}: BF=${lh - rh}`);
  if (node.left) assert.ok(node.left.key < node.key);
  if (node.right) assert.ok(node.right.key > node.key);
  return node.height;
}

test('AVLDictionary insert performs LL, RR, LR, RL rotations and updates existing keys in-place', () => {
  // LL -> Right Rotation
  const ll = new AVLDictionary();
  const rLL = mkRecorder(null);
  assert.equal(ll.insert(30, 'sun', rLL), 'inserted');
  assert.equal(ll.insert(20, 'sea', rLL), 'inserted');
  assert.equal(ll.insert(10, 'sky', rLL), 'inserted');
  assert.equal(ll.root.key, 20);
  assert.equal(ll.root.left.key, 10);
  assert.equal(ll.root.right.key, 30);
  assertAVLInvariant(ll.root);
  assert.ok(rLL.snapshots.some(s => s.meta.rotation?.dir === 'CW'));

  // RR -> Left Rotation
  const rr = new AVLDictionary();
  const rRR = mkRecorder(null);
  rr.insert(10, 'sky', rRR);
  rr.insert(20, 'sea', rRR);
  rr.insert(30, 'sun', rRR);
  assert.equal(rr.root.key, 20);
  assertAVLInvariant(rr.root);
  assert.ok(rRR.snapshots.some(s => s.meta.rotation?.dir === 'CCW'));

  // LR -> Double Rotation
  const lr = new AVLDictionary();
  const rLR = mkRecorder(null);
  lr.insert(30, 'sun', rLR);
  lr.insert(10, 'sky', rLR);
  lr.insert(20, 'sea', rLR);
  assert.equal(lr.root.key, 20);
  assertAVLInvariant(lr.root);

  // RL -> Double Rotation
  const rl = new AVLDictionary();
  const rRL = mkRecorder(null);
  rl.insert(10, 'sky', rRL);
  rl.insert(30, 'sun', rRL);
  rl.insert(20, 'sea', rRL);
  assert.equal(rl.root.key, 20);
  assertAVLInvariant(rl.root);

  // Update existing key in-place without changing height or node count
  const prevHeight = rl.root.height;
  const rUpd = mkRecorder(rl.root);
  assert.equal(rl.insert(20, 'ocean', rUpd), 'updated');
  assert.equal(rl.root.value, 'ocean');
  assert.equal(rl.root.height, prevHeight);
  assert.equal(TreeUtils.getCount(rl.root), 3);
  assert.ok(!rUpd.snapshots.some(s => s.meta.rotation));
});

test('AVLDictionary delete handles two-child inorder successor transfer and rebalancing', () => {
  const dict = new AVLDictionary();
  const silent = { emit() {} };
  for (const [k, v] of [
    [20, 'sea'],
    [10, 'sky'],
    [30, 'sun'],
    [25, 'owl'],
    [40, 'fox']
  ]) {
    dict.insert(k, v, silent);
  }

  const rec = mkRecorder(dict.root);
  assert.equal(dict.delete(20, rec), true);
  assert.equal(dict.root.key, 25);
  assert.equal(dict.root.value, 'owl');
  assertAVLInvariant(dict.root);
  assert.ok(rec.snapshots.some(s => s.meta.transfer?.label === '25: owl'));

  // Deletion triggering rotation
  const dRot = new AVLDictionary();
  for (const [k, v] of [
    [20, 'sea'],
    [10, 'sky'],
    [30, 'sun'],
    [40, 'fox']
  ]) {
    dRot.insert(k, v, silent);
  }
  const rRot = mkRecorder(dRot.root);
  assert.equal(dRot.delete(10, rRot), true);
  assert.equal(dRot.root.key, 30);
  assertAVLInvariant(dRot.root);
  assert.ok(rRot.snapshots.some(s => s.meta.rotation?.dir === 'CCW'));
});

test('AVLDictionary lookup queries, minimum/maximum, and dictionary views work accurately', () => {
  const dict = new AVLDictionary();
  const silent = { emit() {} };
  for (const [k, v] of [
    [30, 'sun'],
    [15, 'sea'],
    [50, 'sky'],
    [10, 'ant']
  ]) {
    dict.insert(k, v, silent);
  }

  const rVal = mkRecorder(dict.root);
  assert.equal(dict.valueOf(15, rVal), 'sea');
  assert.equal(dict.valueOf(99, rVal), null);
  assert.equal(dict.isDefinedAt(50, rVal), true);
  assert.equal(dict.isDefinedAt(7, rVal), false);

  const rMin = mkRecorder(dict.root);
  const minNode = dict.findExtreme('L', rMin);
  assert.equal(minNode.key, 10);
  assert.equal(minNode.value, 'ant');

  const rMax = mkRecorder(dict.root);
  const maxNode = dict.findExtreme('R', rMax);
  assert.equal(maxNode.key, 50);
  assert.equal(maxNode.value, 'sky');

  const views = TreeUtils.getDictionaryViews(dict.root);
  assert.deepEqual(views.keys, [10, 15, 30, 50]);
  assert.deepEqual(views.values, ['"ant"', '"sea"', '"sun"', '"sky"']);
  assert.deepEqual(views.entries, ['(10, "ant")', '(15, "sea")', '(30, "sun")', '(50, "sky")']);
});

test('AVLDictSceneCompiler renders split circle nodes and 2-cell struct pairs across light & dark themes', () => {
  const plugin = runtime.getApp('avldictionary');
  const init = plugin.buildInitial();
  const snap = init.snapshots[0];

  for (const mode of ['light', 'dark']) {
    const theme = CORE_THEMES[mode];

    // Circle view
    const circleOpts = { structView: false, showBalanceFactor: true, showNulls: true };
    const circleResolved = AVLDictLayout.resolve(snap, circleOpts);
    const circleScene = AVLDictSceneCompiler.compile({
      snapA: { ...snap, resolved: circleResolved },
      snapB: null,
      t: 1,
      rawMorphProgress: 1,
      playbackState: 'IDLE',
      theme,
      viewOpts: circleOpts,
      hoveredRecordId: null
    });
    const circleNodes = circleScene.records.filter(r => String(r.id).startsWith('node:'));
    assert.equal(circleNodes.length, 5);
    for (const rec of circleNodes) {
      assert.equal(rec.shape, 'circle');
      assert.ok(rec.subText && rec.subText.length > 0, 'Circle node must include subText value');
      assert.equal(rec.badges.length, 2, 'Height + BF badges expected when showBalanceFactor is true');
    }

    // Struct (Implementation) view
    const structOpts = { structView: true, showBalanceFactor: true, showNulls: true };
    const structResolved = AVLDictLayout.resolve(snap, structOpts);
    const structScene = AVLDictSceneCompiler.compile({
      snapA: { ...snap, resolved: structResolved },
      snapB: null,
      t: 1,
      rawMorphProgress: 1,
      playbackState: 'IDLE',
      theme,
      viewOpts: structOpts,
      hoveredRecordId: null
    });
    const structNodes = structScene.records.filter(r => String(r.id).startsWith('node:'));
    assert.equal(structNodes.length, 5);
    for (const rec of structNodes) {
      assert.equal(rec.shape, 'cells');
      // 2 external pair cells (key + value) + 4 strip cells (elem, height, left, right) = 6
      assert.equal(rec.cells.length, 6);
      assert.equal(rec.cells[1].fill, theme.DICT_VAL_BG);
    }
    assert.ok(
      structScene.connectors.some(c => c.id === 'ptr:root->rootNode'),
      'Root pointer arrow expected in struct view'
    );
  }
});

test('tree floating insert probe is marked abovePointers so it renders over root in implementation view', () => {
  const dict = new AVLDictionary();
  const silent = { emit() {} };
  dict.insert(30, 'sun', silent);

  const rec = mkRecorder(dict.root);
  dict.insert(15, 'sea', rec);
  const compareSnap = rec.snapshots.find(s => s.meta.floating && !s.meta.floating.pillOnly);
  assert.ok(compareSnap, 'Expected a floating comparison snapshot during insert');

  const structOpts = { structView: true, showBalanceFactor: false, showNulls: true };
  const resolved = AVLDictLayout.resolve(compareSnap, structOpts);
  const scene = AVLDictSceneCompiler.compile({
    snapA: { ...compareSnap, resolved },
    snapB: null,
    t: 1,
    rawMorphProgress: 1,
    playbackState: 'IDLE',
    theme: CORE_THEMES.light,
    viewOpts: structOpts,
    hoveredRecordId: null
  });

  const probe = scene.records.find(r => r.id === 'floating:node');
  assert.ok(probe, 'Expected floating:node record');
  assert.equal(probe.abovePointers, true, 'Floating insert probe must draw above root pointer & arrows');
});


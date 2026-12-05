import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const AlgoStruct = loadAlgoStruct([
  'apps/bst/model.js',
  'apps/bst/layout.js',
  'apps/bst/adapter.js'
]);
const { TraceRecorder, CORE_THEMES } = AlgoStruct.core;
const { BST, TreeUtils, emptyBSTMeta, BSTLayout, BSTSceneCompiler, getFloatingPos } = AlgoStruct.domains.bst;

function isValidBST(node, min = -Infinity, max = Infinity) {
  if (!node) return true;
  if (node.value <= min || node.value >= max) return false;
  return isValidBST(node.left, min, node.value) && isValidBST(node.right, node.value, max);
}

test('BST stays unbalanced (no rotations) and emits floating + activeNull steps during insert', () => {
  const tree = new BST();
  const silent = { emit() {} };
  for (const v of [10, 20, 30]) tree.insert(v, silent);

  assert.equal(tree.root?.value, 10);
  assert.equal(tree.root?.left, null);
  assert.equal(tree.root?.right?.value, 20);
  assert.equal(tree.root?.right?.right?.value, 30);

  const rec = new TraceRecorder(tree.root, emptyBSTMeta());
  assert.equal(tree.insert(25, rec), true);
  assert.ok(isValidBST(tree.root));

  const floatingSteps = rec.snapshots.filter(s => s.meta?.floating && !s.meta.floating.isNullTarget);
  assert.equal(floatingSteps.length, 3);
  assert.deepEqual(
    floatingSteps.map(s => s.meta.floating.targetVal),
    [10, 20, 30]
  );

  const nullTargetStep = rec.snapshots.find(s => s.meta?.floating?.isNullTarget);
  assert.ok(nullTargetStep);
  assert.equal(nullTargetStep.meta.floating.side, 'L');
  assert.deepEqual(nullTargetStep.meta.activeNull, {
    nodeId: tree.root.right.right.id,
    side: 'L',
    colorKey: 'VISIT'
  });

  const hasCheckOrRotation = rec.snapshots.some(
    s =>
      [...(s.meta?.highlights?.values() || [])].includes('CHECK') ||
      Boolean(s.meta?.rotation) ||
      Boolean(s.meta?.unbalancedPathIds?.length)
  );
  assert.equal(hasCheckOrRotation, false);

  const insertedHighlightStep = rec.snapshots.find(s =>
    [...(s.meta?.highlights?.values() || [])].includes('NEW')
  );
  assert.ok(insertedHighlightStep);
});

test('BST insert ignores duplicates with FOUND highlight and supports empty root insertion', () => {
  const tree = new BST();
  const recEmpty = new TraceRecorder(null, emptyBSTMeta());
  assert.equal(tree.insert(50, recEmpty), true);
  assert.equal(tree.root?.value, 50);
  assert.equal(recEmpty.snapshots.some(s => s.meta?.floating), false);

  const recDup = new TraceRecorder(tree.root, emptyBSTMeta());
  assert.equal(tree.insert(50, recDup), false);
  const dupSnap = recDup.snapshots.find(s => s.meta?.highlights?.get(tree.root.id) === 'FOUND');
  assert.ok(dupSnap);
  assert.equal(dupSnap.pause, 0.72);
});

test('BST search emits pillOnly comparisons on visit and activeNull DELETE on miss', () => {
  const emptyTree = new BST();
  const recEmpty = new TraceRecorder(null, emptyBSTMeta());
  assert.equal(emptyTree.search(10, recEmpty), false);
  assert.equal(recEmpty.snapshots.at(-1)?.pause, 0.72);

  const tree = new BST();
  const silent = { emit() {} };
  for (const v of [50, 25, 75, 10, 35]) tree.insert(v, silent);

  const recFound = new TraceRecorder(tree.root, emptyBSTMeta());
  assert.equal(tree.search(35, recFound), true);
  const pills = recFound.snapshots.filter(s => s.meta?.floating?.pillOnly);
  assert.deepEqual(
    pills.map(s => s.meta.floating.targetVal),
    [50, 25, 35]
  );
  const matchSnap = recFound.snapshots.find(s => s.meta?.floating?.targetVal === 35);
  assert.equal(matchSnap?.meta.highlights.get(tree.root.left.right.id), 'FOUND');
  assert.equal(matchSnap?.pause, 0.72);

  const recMiss = new TraceRecorder(tree.root, emptyBSTMeta());
  assert.equal(tree.search(40, recMiss), false);
  const missNullSnap = recMiss.snapshots.find(s => s.meta?.activeNull);
  assert.deepEqual(missNullSnap?.meta.activeNull, {
    nodeId: tree.root.left.right.id,
    side: 'R',
    colorKey: 'DELETE'
  });
  assert.equal(missNullSnap?.pause, 0.72);
});

test('BST delete uses AVL-style successor replacement arrow, transfer pill, and recursive cleanup without rotations', () => {
  const tree = new BST();
  const silent = { emit() {} };
  for (const v of [50, 25, 75, 10, 35, 30, 40]) tree.insert(v, silent);

  const rec = new TraceRecorder(tree.root, emptyBSTMeta());
  assert.equal(tree.delete(25, rec), true);
  assert.ok(isValidBST(tree.root));
  assert.equal(tree.root?.left?.value, 30);
  assert.equal(TreeUtils.getStats(tree.root).inorder, '10, 30, 35, 40, 50, 75');

  const arrowSnap = rec.snapshots.find(s => (s.meta?.arrows || []).length > 0);
  assert.ok(arrowSnap);
  assert.equal(arrowSnap.pause, 0.72);

  const transferSnap = rec.snapshots.find(s => Boolean(s.meta?.transfer));
  assert.ok(transferSnap);
  assert.equal(transferSnap.meta.transfer.val, 30);

  const hasCheckOrRotation = rec.snapshots.some(
    s =>
      [...(s.meta?.highlights?.values() || [])].includes('CHECK') ||
      Boolean(s.meta?.rotation) ||
      Boolean(s.meta?.unbalancedPathIds?.length)
  );
  assert.equal(hasCheckOrRotation, false);
});

test('BSTSceneCompiler renders floating elements, null pills, replacement arrows, transfer pills, and flying inserts in both views', () => {
  const tree = new BST();
  const silent = { emit() {} };
  for (const v of [50, 25, 75, 10, 35, 30]) tree.insert(v, silent);

  const recIns = new TraceRecorder(tree.root, emptyBSTMeta());
  tree.insert(40, recIns);
  const resolvedSnaps = recIns.snapshots.map(s => ({
    ...s,
    resolved: BSTLayout.resolve(s, { structView: false })
  }));

  const nullTargetIdx = resolvedSnaps.findIndex(s => s.meta?.floating?.isNullTarget);
  const newNodeIdx = resolvedSnaps.findIndex(s =>
    [...(s.meta?.highlights?.values() || [])].includes('NEW')
  );
  assert.ok(nullTargetIdx >= 0 && newNodeIdx === nullTargetIdx + 1);

  const theme = CORE_THEMES.light;
  const compileStep = (snapA, snapB, t, structView, showNulls = true) =>
    BSTSceneCompiler.compile({
      snapA: { ...snapA, resolved: BSTLayout.resolve(snapA, { structView }) },
      snapB: snapB ? { ...snapB, resolved: BSTLayout.resolve(snapB, { structView }) } : null,
      t,
      rawMorphProgress: t,
      playbackState: snapB ? 'MORPH' : 'IDLE',
      theme,
      viewOpts: { structView, showNulls, showDepthHeight: false },
      hoveredRecordId: null,
      dimGroupIds: null
    });

  // 1. Comparing floating node + tether + decision pill (both Circle & Struct views)
  for (const structView of [false, true]) {
    const scene = compileStep(resolvedSnaps[1], null, 1, structView);
    assert.ok(scene.records.some(r => r.id === 'floating:node'));
    assert.ok(scene.overlays.some(o => o.id === 'floating:tether'));
    const dec = scene.overlays.find(o => o.id === 'floating:decision');
    assert.equal(dec?.text, '40 < 50 → L');

    const bounds = BSTLayout.getBounds(BSTLayout.resolve(resolvedSnaps[1], { structView }), { structView }, resolvedSnaps[1]);
    const fPos = getFloatingPos(BSTLayout.resolve(resolvedSnaps[1], { structView }), resolvedSnaps[1].meta.floating, structView);
    assert.ok(bounds.minY <= fPos.y);
  }

  // 2. Null target renders nullpill even when showNulls is false
  for (const structView of [false, true]) {
    const scene = compileStep(resolvedSnaps[nullTargetIdx], null, 1, structView, false);
    assert.ok(scene.overlays.some(o => o.id.startsWith('nullpill:') && o.text === 'null'));
  }

  // 3. New leaf flies from floating pos into final leaf position during morph
  {
    const snapA = resolvedSnaps[nullTargetIdx];
    const snapB = resolvedSnaps[newNodeIdx];
    const sceneMid = compileStep(snapA, snapB, 0.5, false);
    const fPos = getFloatingPos(snapA.resolved, snapA.meta.floating, false);
    const bPos = snapB.resolved.layout.get(tree.root.left.right.right.id);
    const newRec = sceneMid.records.find(r => r.id === `node:${tree.root.left.right.right.id}`);
    assert.ok(Math.abs(newRec.x - (fPos.x + bPos.x) / 2) < 1e-6);
    assert.ok(Math.abs(newRec.y - (fPos.y + bPos.y) / 2) < 1e-6);
  }

  // 4. Delete replacement arrow & animated transfer pill
  const recDel = new TraceRecorder(tree.root, emptyBSTMeta());
  tree.delete(25, recDel);
  const arrowSnap = recDel.snapshots.find(s => (s.meta?.arrows || []).length > 0);
  const transferSnap = recDel.snapshots.find(s => Boolean(s.meta?.transfer));
  const arrowScene = compileStep(arrowSnap, null, 1, false);
  assert.ok(arrowScene.connectors.some(c => c.id.startsWith('replace:')));

  const transferScene = compileStep(arrowSnap, transferSnap, 0.5, false);
  assert.ok(transferScene.connectors.some(c => c.id === 'transfer:line'));
  assert.ok(transferScene.overlays.some(o => o.id === 'transfer:pill' && o.text === '30'));
});

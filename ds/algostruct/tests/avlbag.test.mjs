import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const runtime = loadAlgoStruct([
  'shared/js/core/visualPrimitives.js',
  'shared/js/core/visualComponents.js',
  'shared/js/core/semanticScene.js',
  'shared/js/core/trace.js',
  'shared/js/ui/chrome.js',
  'apps/avlbag/model.js',
  'apps/avlbag/layout.js',
  'apps/avlbag/adapter.js',
  'apps/avlbag/descriptor.js',
  'apps/avlbag/app.js'
]);

const { AVLBag, TreeUtils, emptyAVLBagMeta, AVLBagLayout, AVLBagSceneCompiler } =
  runtime.domains.avlbag;
const { TraceRecorder, CORE_THEMES } = runtime.core;

const mkRecorder = state =>
  new TraceRecorder(state, emptyAVLBagMeta(), '', 0, { getLayoutKey: s => s });

function assertAVLBagInvariant(node) {
  if (!node) return 0;
  const lh = assertAVLBagInvariant(node.left);
  const rh = assertAVLBagInvariant(node.right);
  assert.equal(node.height, 1 + Math.max(lh, rh));
  assert.ok(node.count >= 1, `Node ${node.elem} must have count >= 1`);
  assert.ok(Math.abs(lh - rh) <= 1, `Unbalanced node ${node.elem}: BF=${lh - rh}`);
  if (node.left) assert.ok(node.left.elem < node.elem);
  if (node.right) assert.ok(node.right.elem > node.elem);
  return node.height;
}

test('AVLBag insert performs LL, RR, LR, RL rotations and increments duplicates without changing shape', () => {
  // LL -> Right Rotation
  const ll = new AVLBag();
  const rLL = mkRecorder(null);
  assert.equal(ll.insert(30, rLL), 'inserted');
  assert.equal(ll.insert(20, rLL), 'inserted');
  assert.equal(ll.insert(10, rLL), 'inserted');
  assert.equal(ll.root.elem, 20);
  assert.equal(ll.root.left.elem, 10);
  assert.equal(ll.root.right.elem, 30);
  assertAVLBagInvariant(ll.root);
  assert.ok(rLL.snapshots.some(s => s.meta.rotation?.dir === 'CW'));

  // RR -> Left Rotation
  const rr = new AVLBag();
  const rRR = mkRecorder(null);
  rr.insert(10, rRR);
  rr.insert(20, rRR);
  rr.insert(30, rRR);
  assert.equal(rr.root.elem, 20);
  assertAVLBagInvariant(rr.root);
  assert.ok(rRR.snapshots.some(s => s.meta.rotation?.dir === 'CCW'));

  // LR -> Double Rotation
  const lr = new AVLBag();
  const rLR = mkRecorder(null);
  lr.insert(30, rLR);
  lr.insert(10, rLR);
  lr.insert(20, rLR);
  assert.equal(lr.root.elem, 20);
  assertAVLBagInvariant(lr.root);

  // RL -> Double Rotation
  const rl = new AVLBag();
  const rRL = mkRecorder(null);
  rl.insert(10, rRL);
  rl.insert(30, rRL);
  rl.insert(20, rRL);
  assert.equal(rl.root.elem, 20);
  assertAVLBagInvariant(rl.root);

  // Duplicate insert increments count without changing height or distinct count
  const prevHeight = rl.root.height;
  const rInc = mkRecorder(rl.root);
  assert.equal(rl.insert(20, rInc), 'incremented');
  assert.equal(rl.root.count, 2);
  assert.equal(rl.root.height, prevHeight);
  assert.equal(TreeUtils.getDistinctCount(rl.root), 3);
  assert.equal(TreeUtils.getTotalSize(rl.root), 4);
  assert.ok(!rInc.snapshots.some(s => s.meta.rotation));
  assert.ok(rInc.snapshots.some(s => s.meta.flashCountIds.includes(rl.root.id)));
});

test('AVLBag delete decrements counts > 1, removes at 1, and handles 2-child successor with count > 1', () => {
  const bag = new AVLBag();
  const silent = { emit() {} };
  for (const v of [20, 10, 30, 25, 25, 25, 40]) {
    bag.insert(v, silent);
  }
  assert.equal(bag.occurrences(25, silent), 3);

  // Decrement count on node 25 (3 -> 2)
  const rDec = mkRecorder(bag.root);
  assert.equal(bag.delete(25, rDec), 'decremented');
  assert.equal(bag.occurrences(25, silent), 2);
  assert.equal(TreeUtils.getDistinctCount(bag.root), 5);
  assert.ok(rDec.snapshots.some(s => (s.meta.flashCountIds || []).length > 0));

  // Two-child deletion of 20 replaces with successor 25 (x2) and force-removes old 25 node
  const rDel = mkRecorder(bag.root);
  assert.equal(bag.delete(20, rDel), 'removed');
  assert.equal(bag.root.elem, 25);
  assert.equal(bag.root.count, 2);
  assert.equal(bag.occurrences(25, silent), 2);
  assert.equal(TreeUtils.getDistinctCount(bag.root), 4);
  assertAVLBagInvariant(bag.root);
  assert.ok(rDel.snapshots.some(s => s.meta.transfer?.label === '25 (×2)'));

  // Deletion triggering rotation
  const bRot = new AVLBag();
  for (const v of [20, 10, 30, 30, 40]) {
    bRot.insert(v, silent);
  }
  const rRot = mkRecorder(bRot.root);
  assert.equal(bRot.delete(10, rRot), 'removed');
  assert.equal(bRot.root.elem, 30);
  assert.equal(bRot.root.count, 2);
  assertAVLBagInvariant(bRot.root);
  assert.ok(rRot.snapshots.some(s => s.meta.rotation?.dir === 'CCW'));
});

test('AVLBag occurrences, minimum/maximum, and bag summary views work accurately', () => {
  const bag = new AVLBag();
  const silent = { emit() {} };
  for (const v of [30, 15, 50, 15, 10, 30, 30]) {
    bag.insert(v, silent);
  }

  const rOcc = mkRecorder(bag.root);
  assert.equal(bag.occurrences(30, rOcc), 3);
  assert.ok(rOcc.snapshots.some(s => s.meta.flashCountIds.includes(bag.root.id)));
  assert.equal(bag.occurrences(15, rOcc), 2);
  assert.equal(bag.occurrences(99, rOcc), 0);

  const minNode = bag.findExtreme('L', mkRecorder(bag.root));
  assert.equal(minNode.elem, 10);
  assert.equal(minNode.count, 1);

  const maxNode = bag.findExtreme('R', mkRecorder(bag.root));
  assert.equal(maxNode.elem, 50);
  assert.equal(maxNode.count, 1);

  const views = TreeUtils.getBagViews(bag.root);
  assert.deepEqual(views.distinct, [10, 15, 30, 50]);
  assert.deepEqual(views.expanded, [10, 15, 15, 30, 30, 30, 50]);
  assert.equal(TreeUtils.getTotalSize(bag.root), 7);
});

test('AVLBagSceneCompiler renders split circle nodes, 3-level Node -> Entry(elemPtr, count) -> Element structs, circle-only flash, and interactivity', () => {
  const plugin = runtime.getApp('avlbag');
  const init = plugin.buildInitial();
  const snap = init.snapshots[0];

  for (const mode of ['light', 'dark']) {
    const theme = CORE_THEMES[mode];

    // Circle view
    const circleOpts = { structView: false, showBalanceFactor: true, showNulls: true };
    const circleResolved = AVLBagLayout.resolve(snap, circleOpts);
    const circleScene = AVLBagSceneCompiler.compile({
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
      assert.ok(String(rec.subText).startsWith('×'), 'Circle node must include ×count subText');
      assert.equal(rec.badges.length, 2, 'Height + BF badges expected when showBalanceFactor is true');
    }

    // Struct (Implementation) view (3-level: Node[elem|H|L|R] -> Entry[elemPtr|count] -> Element)
    const structOpts = { structView: true, showBalanceFactor: true, showNulls: true };
    const structResolved = AVLBagLayout.resolve(snap, structOpts);
    const structScene = AVLBagSceneCompiler.compile({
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
    const entryStructs = structScene.records.filter(r => String(r.id).startsWith('entry:'));
    const elemBoxes = structScene.records.filter(r => String(r.id).startsWith('box:elem:'));
    assert.equal(structNodes.length, 5);
    assert.equal(entryStructs.length, 5);
    assert.equal(elemBoxes.length, 5);

    for (const rec of structNodes) {
      const id = rec.id.slice('node:'.length);
      assert.equal(rec.shape, 'cells');
      assert.equal(rec.cells.length, 4);
      assert.equal(rec.interactive, true);
      assert.ok(rec.relatedIds && typeof rec.payload?.elem === 'number');
      assert.equal(rec.cells[0].fill, theme.STRUCT_ELEM_PTR_BG);
      assert.equal(rec.cells[1].fill, theme.STRUCT_META_BG);
      assert.equal(rec.cells[2].fill, theme.NODE_PTR_BG);
      assert.equal(rec.cells[3].fill, theme.NODE_PTR_BG);

      const entryRec = entryStructs.find(r => r.id === `entry:${id}`);
      const elemRec = elemBoxes.find(r => r.id === `box:elem:${id}`);
      assert.ok(entryRec && entryRec.cells.length === 2 && entryRec.interactive === true);
      assert.ok(entryRec.relatedIds && entryRec.payload?.elem === rec.payload.elem);
      assert.equal(entryRec.cells[0].fill, theme.NODE_PTR_BG);
      assert.equal(entryRec.cells[1].fill, theme.NODE_VAL_BG);
      assert.equal(entryRec.cells[1].textColor, theme.VAL_TEXT);
      assert.equal(entryRec.cells[1].stroke, theme.NODE_VAL_BG);
      assert.ok(elemRec && elemRec.cells[0].fill === theme.NODE_VAL_BG && elemRec.interactive === true);

      const elemArrow = structScene.connectors.find(c => c.id === `struct:elem:${id}`);
      const entryElemArrow = structScene.connectors.find(c => c.id === `struct:entryElem:${id}`);
      assert.ok(elemArrow && elemArrow.x2 < elemArrow.x1, 'node.elem must point left to Entry struct');
      assert.ok(entryElemArrow && entryElemArrow.x2 < entryElemArrow.x1, 'Entry elemPtr must point left to Element box');
    }

    // Zero overlaps across all records in structView
    const rectsOverlap = (a, b) =>
      !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
    for (let i = 0; i < structScene.records.length; i++) {
      for (let j = i + 1; j < structScene.records.length; j++) {
        const ra = structScene.records[i];
        const rb = structScene.records[j];
        assert.equal(rectsOverlap(ra, rb), false, `Overlap in AVLBag structView (${mode}): ${ra.id} vs ${rb.id}`);
      }
    }
  }
});

test('AVLBag flashes count ONLY with circleFlash (no square border) and compiles rotations/delete/hover cleanly', () => {
  const bag = new AVLBag();
  const silent = { emit() {} };
  for (const v of [30, 20, 40, 10, 25]) bag.insert(v, silent);

  const rOcc = mkRecorder(bag.root);
  bag.occurrences(30, rOcc);
  const flashSnap = rOcc.snapshots.find(s => (s.meta.flashCountIds || []).length > 0);
  assert.ok(flashSnap, 'Expected flashCountIds snapshot during occurrences');

  for (const structView of [false, true]) {
    const opts = { structView, showBalanceFactor: true, showNulls: true };
    const resolved = AVLBagLayout.resolve(flashSnap, opts);
    const sc = AVLBagSceneCompiler.compile({
      snapA: { ...flashSnap, resolved },
      snapB: null,
      t: 1,
      rawMorphProgress: 1,
      playbackState: 'IDLE',
      theme: CORE_THEMES.light,
      viewOpts: opts,
      hoveredRecordId: null
    });
    assert.equal(sc.animated, true, 'Scene should request animation loop while circleFlash is active');
    const flashOverlays = sc.overlays.filter(o => o.kind === 'circleFlash');
    assert.equal(flashOverlays.length, 1, 'Circle flash overlay expected on active count');
    if (structView) {
      const entryRec = sc.records.find(r => r.id === `entry:${bag.root.id}`);
      assert.equal(entryRec.cells[1].stroke, CORE_THEMES.light.NODE_VAL_BG, 'Count cell must not draw a rectangular highlight stroke');
    }
  }

  // Rotation & delete compilation + overlap check + hover focus propagation
  const rIns = mkRecorder(bag.root);
  bag.insert(5, rIns); // triggers LL rotation
  const rDel = mkRecorder(bag.root);
  bag.delete(30, rDel); // triggers successor transfer & rebalance

  const structOpts = { structView: true, showBalanceFactor: true, showNulls: true };
  const rectsOverlap = (a, b) =>
    !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);

  for (const mode of ['light', 'dark']) {
    const theme = CORE_THEMES[mode];
    for (const snaps of [rIns.snapshots, rDel.snapshots]) {
      const resolvedSnaps = snaps.map(s => ({ ...s, resolved: AVLBagLayout.resolve(s, structOpts) }));
      for (let i = 0; i < resolvedSnaps.length; i++) {
        const sc = AVLBagSceneCompiler.compile({
          snapA: resolvedSnaps[i],
          snapB: i + 1 < resolvedSnaps.length ? resolvedSnaps[i + 1] : null,
          t: i + 1 < resolvedSnaps.length ? 0.5 : 1,
          rawMorphProgress: 0.5,
          playbackState: i + 1 < resolvedSnaps.length ? 'MORPH' : 'IDLE',
          theme,
          viewOpts: structOpts,
          hoveredRecordId: null
        });
        for (const rec of sc.records) {
          assert.ok(Number.isFinite(rec.x) && Number.isFinite(rec.y), `Non-finite record ${rec.id}`);
        }
        const staticRecs = sc.records.filter(r => !String(r.id).startsWith('floating:') && (r.scale ?? 1) > 0.99);
        for (let a = 0; a < staticRecs.length; a++) {
          for (let b = a + 1; b < staticRecs.length; b++) {
            assert.equal(
              rectsOverlap(staticRecs[a], staticRecs[b]),
              false,
              `Overlap (${mode}) step ${i}: ${staticRecs[a].id} vs ${staticRecs[b].id}`
            );
          }
        }
      }
    }

    const lastSnap = rDel.snapshots[rDel.snapshots.length - 1];
    const resolvedLast = AVLBagLayout.resolve(lastSnap, structOpts);
    const rootId = lastSnap.state.id;
    const hoverScene = AVLBagSceneCompiler.compile({
      snapA: { ...lastSnap, resolved: resolvedLast },
      snapB: null,
      t: 1,
      rawMorphProgress: 1,
      playbackState: 'IDLE',
      theme,
      viewOpts: structOpts,
      hoveredRecordId: `entry:${rootId}`
    });
    assert.equal(hoverScene.records.find(r => r.id === `node:${rootId}`)?.ringColor, theme.RING_FOCUS);
    assert.equal(hoverScene.records.find(r => r.id === `entry:${rootId}`)?.ringColor, theme.RING_FOCUS);
    assert.equal(hoverScene.records.find(r => r.id === `box:elem:${rootId}`)?.ringColor, theme.RING_FOCUS);
  }
});

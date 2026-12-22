import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { CORE_THEMES } from '../../core/themes';
import { TraceRecorder } from '../../core/trace';
import { AVLSceneCompiler } from '../avl/adapter';
import { AVLLayout } from '../avl/layout';
import { emptyAVLMeta, TreeUtils, type AVLNode, type AVLTraceMeta } from '../avl/model';
import { BSTModel } from './model';

test('BST adapter preserves unbalanced structure, identity, and in-order trace', () => {
  const tree = new BSTModel();
  const rec = new TraceRecorder<AVLNode | null, AVLTraceMeta>(null, emptyAVLMeta());
  for (const value of [10, 20, 30]) tree.insert(value, rec);
  assert.equal(tree.root?.value, 10);
  assert.equal(TreeUtils.getHeight(tree.root), 3);
  const root = tree.root;
  assert.equal(tree.insert(20, rec), false);
  assert.equal(tree.root, root);
  assert.deepEqual(tree.inOrder(rec), [10, 20, 30]);
  assert.ok(rec.snapshots.some(s => s.meta.sequence?.join(',') === '10,20,30'));
  assert.equal(tree.findExtreme('L', rec), 10);
  assert.equal(tree.delete(20, rec), true);
  assert.deepEqual(TreeUtils.getTraversals(tree.root).inorder, [10, 30]);
});

test('BST renders three-cell memory records and optional depth and height', () => {
  const tree = new BSTModel();
  const rec = new TraceRecorder<AVLNode | null, AVLTraceMeta>(null, emptyAVLMeta());
  tree.insert(10, rec);
  tree.insert(20, rec);
  tree.inOrder(rec);
  for (const structView of [false, true]) {
    const opts = { bst: true, structView, showBalanceFactor: true, showNulls: true };
    const snaps = rec.snapshots.map(s => ({ ...s, resolved: AVLLayout.resolve(s, opts) }));
    for (let i = 0; i < snaps.length; i++) {
      for (const theme of [CORE_THEMES.light, CORE_THEMES.dark]) {
        const scene = AVLSceneCompiler.compile({
          snapA: snaps[i], snapB: snaps[i + 1] ?? null, t: 0.5, rawMorphProgress: 0.5,
          playbackState: 'MORPH', theme, viewOpts: opts, hoveredRecordId: null, dimGroupIds: null
        });
        for (const record of scene.records.filter(r => r.id.startsWith('node:'))) {
          assert.equal(record.badges?.length, 2);
          if (structView) {
            assert.equal(record.w, 57);
            assert.equal(record.cells?.length, 4);
          }
        }
        if (snaps[i].meta.sequence?.length) assert.ok(scene.sequenceRibbon);
      }
    }
  }
});

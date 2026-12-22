import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { TraceRecorder } from '../../core/trace';
import { type AVLNode, type AVLTraceMeta, TreeUtils, emptyAVLMeta } from '../avl/model';
import { AVLSetModel } from './model';

test('set operations retain unique elements and expose traversal traces for extremes', () => {
  const set = new AVLSetModel();
  const rec = new TraceRecorder<AVLNode | null, AVLTraceMeta>(null, emptyAVLMeta());
  for (const n of [30, 10, 20, 40]) assert.equal(set.insert(n, rec), true);
  assert.equal(set.insert(20, rec), false);
  assert.deepEqual(TreeUtils.getTraversals(set.root).inorder, [10, 20, 30, 40]);
  assert.equal(set.search(20, rec), true);
  assert.equal(set.search(50, rec), false);
  assert.equal(set.findExtreme('L', rec), 10);
  assert.equal(set.findExtreme('R', rec), 40);
  assert.ok(rec.snapshots.some(s => s.text === 'minimum() = 10' && s.meta.activeNull?.side === 'L'));
  assert.equal(set.delete(20, rec), true);
  assert.deepEqual(TreeUtils.getTraversals(set.root).inorder, [10, 30, 40]);
});

test('empty extremes report the exception without changing the set', () => {
  const set = new AVLSetModel();
  const rec = new TraceRecorder<AVLNode | null, AVLTraceMeta>(null, emptyAVLMeta());
  assert.equal(set.findExtreme('L', rec), null);
  assert.match(rec.snapshots.at(-1)!.text, /NoSuchElementException/);
});

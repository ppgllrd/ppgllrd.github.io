import assert from 'node:assert/strict';
import test from 'node:test';
import { TraceRecorder } from '../../core/trace';
import { AVLNode, type AVLTraceMeta, AVLTree, TreeUtils, emptyAVLMeta } from './model';

function isBalancedBST(node: AVLNode | null, min = -Infinity, max = Infinity): boolean {
  if (!node) return true;
  if (node.value <= min || node.value >= max) return false;
  const bf = Math.abs(TreeUtils.getBalance(node));
  if (bf > 1) return false;
  const expectedHeight = 1 + Math.max(TreeUtils.getHeight(node.left), TreeUtils.getHeight(node.right));
  if (node.height !== expectedHeight) return false;
  return isBalancedBST(node.left, min, node.value) && isBalancedBST(node.right, node.value, max);
}

test('AVLTree handles LL, RR, LR, and RL rotations cleanly', () => {
  // LL -> Right Rotation
  {
    const tree = new AVLTree();
    const rec = new TraceRecorder<AVLNode | null, AVLTraceMeta>(null, emptyAVLMeta());
    for (const v of [30, 20, 10]) tree.insert(v, rec);
    assert.equal(tree.root?.value, 20);
    assert.equal(tree.root?.left?.value, 10);
    assert.equal(tree.root?.right?.value, 30);
    assert.ok(isBalancedBST(tree.root));
  }

  // RR -> Left Rotation
  {
    const tree = new AVLTree();
    const rec = new TraceRecorder<AVLNode | null, AVLTraceMeta>(null, emptyAVLMeta());
    for (const v of [10, 20, 30]) tree.insert(v, rec);
    assert.equal(tree.root?.value, 20);
    assert.equal(tree.root?.left?.value, 10);
    assert.equal(tree.root?.right?.value, 30);
    assert.ok(isBalancedBST(tree.root));
  }

  // LR -> Left-Right Double Rotation
  {
    const tree = new AVLTree();
    const rec = new TraceRecorder<AVLNode | null, AVLTraceMeta>(null, emptyAVLMeta());
    for (const v of [30, 10, 20]) tree.insert(v, rec);
    assert.equal(tree.root?.value, 20);
    assert.equal(tree.root?.left?.value, 10);
    assert.equal(tree.root?.right?.value, 30);
    assert.ok(isBalancedBST(tree.root));
  }

  // RL -> Right-Left Double Rotation
  {
    const tree = new AVLTree();
    const rec = new TraceRecorder<AVLNode | null, AVLTraceMeta>(null, emptyAVLMeta());
    for (const v of [10, 30, 20]) tree.insert(v, rec);
    assert.equal(tree.root?.value, 20);
    assert.equal(tree.root?.left?.value, 10);
    assert.equal(tree.root?.right?.value, 30);
    assert.ok(isBalancedBST(tree.root));
  }
});

test('AVLTree ignores duplicates and maintains balance across deletions', () => {
  const tree = new AVLTree();
  const rec = new TraceRecorder<AVLNode | null, AVLTraceMeta>(null, emptyAVLMeta());
  for (const v of [50, 30, 70, 20, 40, 60, 80, 35, 45]) {
    assert.equal(tree.insert(v, rec), true);
  }
  assert.equal(tree.insert(40, rec), false);
  assert.equal(TreeUtils.getCount(tree.root), 9);

  // Delete node with two children (30) and root (50)
  assert.equal(tree.delete(30, rec), true);
  assert.equal(tree.delete(50, rec), true);
  assert.equal(tree.delete(999, rec), false);
  assert.ok(isBalancedBST(tree.root));
  assert.equal(TreeUtils.getCount(tree.root), 7);

  const traversals = TreeUtils.getTraversals(tree.root);
  assert.deepEqual(traversals.inorder, [20, 35, 40, 45, 60, 70, 80]);
  assert.equal(tree.search(45, rec), true);
  assert.equal(tree.search(30, rec), false);
});

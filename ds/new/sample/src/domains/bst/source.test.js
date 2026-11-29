import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { BinarySearchTree, SnapshotRecorder } from './source.js';

test('BST keeps insertion order without rebalancing and traverses in order', () => {
    const tree = new BinarySearchTree();
    const trace = new SnapshotRecorder();
    for (const value of [1, 2, 3]) assert.equal(tree.insert(value, trace), true);
    assert.equal(tree.insert(2, trace), false);
    assert.equal(tree.root.value, 1);
    assert.equal(tree.root.right.right.value, 3);
    assert.deepEqual(tree.inOrder(trace), [1, 2, 3]);
    assert.equal(tree.findMin(trace), 1);
    assert.equal(tree.findMax(trace), 3);
    assert.ok(trace.snapshots.some(snapshot => snapshot.sequence?.join(',') === '1,2,3'));
});

test('deleting a node with two children traces successor replacement', () => {
    const tree = new BinarySearchTree();
    const trace = new SnapshotRecorder();
    for (const value of [4, 2, 6, 5, 7]) tree.insert(value, trace);
    const oldRoot = tree.root;
    assert.equal(tree.delete(4, trace), true);
    assert.equal(tree.root.value, 5);
    assert.equal(tree.root.id, oldRoot.id);
    assert.deepEqual(tree.inOrder(trace), [2, 5, 6, 7]);
    assert.equal(tree.search(4, trace), false);
    assert.ok(trace.snapshots.some(snapshot => snapshot.transfer?.val === 5));
    assert.equal(oldRoot.value, 4);
});

import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { EMPTY_HEAP, SnapshotRecorder, heapModel, heapSnapshots } from './model';

test('insertions, minimum and extraction maintain the min-heap order', () => {
  const model = heapModel(EMPTY_HEAP), recorder = new SnapshotRecorder();
  for (const n of [9, 3, 8, 1, 5]) model.insert(n, recorder);
  assert.equal(model.minimum(recorder), 1);
  const result = [];
  while (model.heap.length) result.push(model.extractMin(recorder));
  assert.deepEqual(result, [1, 3, 5, 8, 9]);
  assert.equal(model.extractMin(recorder), null);
  assert.ok(heapSnapshots(recorder).some(s => s.meta.arrows.length));
});

test('Floyd heapify and mapping preserve individual steps and levels', () => {
  const model = heapModel(EMPTY_HEAP), recorder = new SnapshotRecorder();
  model.buildHeap([8, 5, 7, 2, 1, 4], recorder);
  for (let i = 1; i < model.heap.length; i++) {
    assert.ok(model.heap[Math.floor((i - 1) / 2)].val <= model.heap[i].val);
  }
  assert.ok(recorder.snapshots.some(s => s.heapifiedSet && s.activeSubtree));
  const mapping = new SnapshotRecorder(model.heap);
  model.visualizeArrayMapping(mapping);
  assert.deepEqual([...mapping.snapshots.at(-1)!.levelMap!.entries()], [[0, 0], [1, 1], [2, 1], [3, 2], [4, 2], [5, 2]]);
});

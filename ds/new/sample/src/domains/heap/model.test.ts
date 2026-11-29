import assert from 'node:assert/strict';
import test from 'node:test';
import { TraceRecorder } from '../../core/trace';
import { type HeapItem, type HeapTraceMeta, HeapUtils, MinHeapModel, emptyHeapMeta } from './model';

test('MinHeapModel insert maintains min-heap invariant across sift-ups', () => {
  const model = new MinHeapModel([]);
  const rec = new TraceRecorder<ReadonlyArray<HeapItem>, HeapTraceMeta>([], emptyHeapMeta());
  for (const v of [40, 15, 30, 8, 22, 5]) {
    model.insert(v, rec);
    assert.ok(HeapUtils.isValidMinHeap(model.items));
  }
  assert.equal(model.items[0].value, 5);
  assert.equal(model.items.length, 6);
});

test('MinHeapModel extractMin returns sorted ascending minimums', () => {
  const model = new MinHeapModel([]);
  const rec = new TraceRecorder<ReadonlyArray<HeapItem>, HeapTraceMeta>([], emptyHeapMeta());
  model.buildHeap([25, 10, 42, 3, 18, 7, 31], rec);
  assert.ok(HeapUtils.isValidMinHeap(model.items));

  const extracted: number[] = [];
  while (model.items.length > 0) {
    const min = model.extractMin(rec);
    assert.notEqual(min, null);
    extracted.push(min!);
    assert.ok(HeapUtils.isValidMinHeap(model.items));
  }

  assert.deepEqual(extracted, [3, 7, 10, 18, 25, 31, 42]);
  assert.equal(model.extractMin(rec), null);
});

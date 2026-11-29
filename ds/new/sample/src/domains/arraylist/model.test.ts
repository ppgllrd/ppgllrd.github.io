import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { ArrayListModel, ArrayListState, ArraySnapshotRecorder } from './model';

test('resize copies the buffer and updates pointer and capacity at the correct steps', () => {
  const state = new ArrayListState([2, 4], 2);
  const model = new ArrayListModel(state);
  const rec = new ArraySnapshotRecorder(state);
  model.append(6, rec);
  assert.deepEqual(model.state.values, [2, 4, 6]);
  assert.deepEqual(model.state.storage, [2, 4, 6, '?']);
  const switched = rec.snapshots.find(s => s.meta.redElements)!;
  assert.equal(switched.meta.arrayPointerId, 'new0');
  assert.equal(switched.state.capacity, 2);
  const resized = rec.snapshots.find(s => s.meta.redCapacity)!;
  assert.equal(resized.state.capacity, 4);
  assert.deepEqual(resized.state.values, [2, 4]);
  const sized = rec.snapshots.find(s => s.meta.redSize)!;
  assert.deepEqual(sized.state.values, [2, 4, 6]);
});

test('insert, delete and clear retain the physical buffer', () => {
  const model = new ArrayListModel(new ArrayListState([1, 2, 3], 5));
  const insert = new ArraySnapshotRecorder(model.state);
  model.insert(1, 8, insert);
  assert.deepEqual(model.state.values, [1, 8, 2, 3]);
  assert.equal(insert.snapshots.filter(s => s.meta.moves?.length).length, 2);
  const remove = new ArraySnapshotRecorder(model.state);
  assert.equal(model.deleteAt(1, remove), 8);
  assert.deepEqual(model.state.storage, [1, 2, 3, 3, '?']);
  const clear = new ArraySnapshotRecorder(model.state);
  model.clear(clear);
  assert.deepEqual(model.state.values, []);
  assert.deepEqual(model.state.storage, [1, 2, 3, 3, '?']);
  assert.equal(model.state.capacity, 5);
});

test('indexed operations validate boundaries without mutating state', () => {
  const state = new ArrayListState([7], 2);
  const model = new ArrayListModel(state);
  const rec = new ArraySnapshotRecorder(state);
  assert.equal(model.get(0, rec), 7);
  assert.throws(() => model.get(1, rec), RangeError);
  assert.throws(() => model.insert(-1, 3, rec), RangeError);
  assert.throws(() => model.deleteAt(0.5, rec), RangeError);
  assert.equal(model.state, state);
  model.set(0, 9, new ArraySnapshotRecorder(state));
  assert.deepEqual(model.state.storage, [9, '?']);
});

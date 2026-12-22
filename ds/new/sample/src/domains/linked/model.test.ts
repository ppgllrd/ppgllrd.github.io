import assert from 'node:assert/strict';
import test from 'node:test';
import { SinglyListNode, SinglyListUtils } from '../singly/model';
import { LINKED_VISUAL, LinkedListModel, LinkedSnapshotRecorder } from './model';

test('append uses p_last directly and updates size after both pointer writes', () => {
  const first = new SinglyListNode(12);
  const model = new LinkedListModel(Object.freeze([first]));
  const recorder = new LinkedSnapshotRecorder(model.items);
  model.append(24, recorder);
  assert.deepEqual(SinglyListUtils.toArray(model.items), [12, 24]);
  const id = model.items[1].id;
  const writeNext = recorder.snapshots.findIndex(s => s.meta.redPNext.includes(first.id));
  const writeLast = recorder.snapshots.findIndex(s => s.meta.redPLast);
  assert.ok(writeNext > 0 && writeLast > writeNext);
  assert.equal(recorder.snapshots[writeNext - 2].meta.greenPLast, true);
  assert.equal(recorder.snapshots[writeNext - 1].meta.greenPLast, true);
  assert.equal(recorder.snapshots[writeNext - 1].meta.flashPNext, first.id);
  assert.equal(recorder.snapshots[writeNext].meta.nodes[0].next, id);
  assert.equal(recorder.snapshots[writeLast].meta.lastId, id);
  assert.equal(recorder.snapshots[writeLast].meta.size, 1);
  assert.equal(recorder.snapshots[writeLast].state.length, 1);
  const sizeWrite = recorder.snapshots.find(s => s.text === 'The list size increases by one')!;
  assert.equal(sizeWrite.meta.size, 2);
  assert.deepEqual(sizeWrite.state, model.items);
  assert.ok(recorder.snapshots[writeLast + 1].visualOnly);
  assert.ok(recorder.snapshots[writeLast + 1].keepStatus);
  assert.ok(!recorder.snapshots.some(s => s.meta.ptrs?.some(p => p.label === 'p_current')));
});

test('empty insertions set first and last, and prepend preserves the old tail', () => {
  const model = new LinkedListModel();
  const first = new LinkedSnapshotRecorder(model.items);
  model.prepend(10, first);
  const initialWrite = first.snapshots.find(s => s.meta.redPFirst && s.meta.redPLast)!;
  assert.equal(initialWrite.meta.firstId, model.items[0].id);
  assert.equal(initialWrite.meta.lastId, model.items[0].id);
  assert.equal(initialWrite.meta.size, 0);
  const tailId = model.items[0].id;
  const second = new LinkedSnapshotRecorder(model.items);
  model.prepend(5, second);
  assert.deepEqual(SinglyListUtils.toArray(model.items), [5, 10]);
  const write = second.snapshots.find(s => s.meta.redPFirst)!;
  assert.equal(write.meta.firstId, model.items[0].id);
  assert.equal(write.meta.lastId, tailId);
  assert.equal(write.meta.nodes[0].next, tailId);
  assert.equal(second.snapshots.at(-1)?.state.length, 2);

  const empty = new LinkedListModel();
  const append = new LinkedSnapshotRecorder();
  empty.append(7, append);
  const both = append.snapshots.find(s => s.meta.redPFirst && s.meta.redPLast)!;
  assert.equal(both.meta.firstId, both.meta.lastId);
  assert.deepEqual(append.snapshots.at(-1)?.state, empty.items);
});

test('allocation uses LinkedList geometry and preserves uninitialized and null links', () => {
  const model = new LinkedListModel();
  const prepend = new LinkedSnapshotRecorder();
  model.prepend(1, prepend);
  const allocation = prepend.snapshots.find(s => s.meta.nodes.some(n => n.flashNew))!;
  assert.equal(allocation.meta.nodes[0].y, 78);
  assert.equal(allocation.meta.nodes[0].nextState, 'uninitialized');
  assert.equal(allocation.meta.pnode?.x, 260);
  assert.equal(LINKED_VISUAL.pointerBox.width, 60);
  const append = new LinkedSnapshotRecorder(model.items);
  model.append(2, append);
  const appended = append.snapshots.find(s => s.meta.nodes.some(n => n.flashNew))!;
  assert.equal(appended.meta.nodes.at(-1)?.nextState, 'null');
  assert.equal(appended.meta.nodes.at(-1)?.x, 360 + 174);
});

test('get and set access the tail directly and traverse earlier indices', () => {
  const model = new LinkedListModel(Object.freeze([1, 2, 3].map(v => new SinglyListNode(v))));
  const tail = new LinkedSnapshotRecorder(model.items);
  assert.equal(model.get(2, tail), 3);
  assert.ok(tail.snapshots.some(s => s.meta.greenPLast && s.meta.greenPList));
  assert.ok(!tail.snapshots.some(s => s.meta.ptrs?.length));

  const traversal = new LinkedSnapshotRecorder(model.items);
  assert.equal(model.get(1, traversal), 2);
  assert.ok(traversal.snapshots.some(s => s.meta.redPtrs.includes('p_current')));
  const set = new LinkedSnapshotRecorder(model.items);
  const oldId = model.items[2].id;
  model.set(2, 9, set);
  assert.deepEqual(SinglyListUtils.toArray(model.items), [1, 2, 9]);
  assert.equal(model.items[2].id, oldId);
  const updated = set.snapshots.find(s => s.text === 'The node value is updated to 9')!;
  assert.deepEqual(updated.state, model.items);
  assert.throws(() => model.get(-1, new LinkedSnapshotRecorder(model.items)), RangeError);
  assert.throws(() => model.set(3, 0, new LinkedSnapshotRecorder(model.items)), RangeError);
});

test('middle insert links the new node before updating the size', () => {
  const model = new LinkedListModel(Object.freeze([1, 3, 4].map(v => new SinglyListNode(v))));
  const previous = model.items[0].id;
  const current = model.items[1].id;
  const last = model.items[2].id;
  const trace = new LinkedSnapshotRecorder(model.items);
  model.insert(1, 2, trace);
  assert.deepEqual(SinglyListUtils.toArray(model.items), [1, 2, 3, 4]);
  const allocated = trace.snapshots.find(s => s.meta.nodes.some(n => n.flashNew))!;
  assert.equal(allocated.meta.nodes.at(-1)?.y, 275);
  assert.equal(allocated.meta.nodes.at(-1)?.nextState, 'uninitialized');
  const write = trace.snapshots.find(s => s.meta.redPNext.includes(previous))!;
  assert.equal(write.meta.nodes.find(n => n.id === previous)?.next, model.items[1].id);
  assert.equal(write.meta.nodes.find(n => n.id === model.items[1].id)?.next, current);
  assert.equal(write.meta.size, 3);
  assert.equal(write.meta.lastId, last);
  assert.deepEqual(trace.snapshots.at(-1)?.state, model.items);
  assert.throws(() => model.insert(5, 0, new LinkedSnapshotRecorder(model.items)), RangeError);
});

test('delete updates the appropriate links, tail and dangling pointer', () => {
  for (const index of [0, 1, 2]) {
    const model = new LinkedListModel(Object.freeze([1, 2, 3].map(v => new SinglyListNode(v))));
    const original = model.items;
    const trace = new LinkedSnapshotRecorder(original);
    assert.equal(model.deleteAt(index, trace), original[index].val);
    assert.deepEqual(SinglyListUtils.toArray(model.items), [1, 2, 3].filter((_, i) => i !== index));
    const tailWrite = trace.snapshots.find(s => s.meta.redPLast);
    if (index === 2) assert.equal(tailWrite?.meta.lastId, original[1].id);
    else assert.equal(tailWrite, undefined);
    const freed = trace.snapshots.find(s => s.meta.ptrs?.some(p => p.label === 'p_current' && p.dangling));
    assert.ok(freed);
    assert.equal(freed.meta.ptrs?.find(p => p.label === 'p_current')?.targetX, 360 + index * 174);
    if (index === 1) assert.ok(trace.snapshots.some(s => s.meta.nodes.some(n => n.detourAmount === 1)));
    if (index === 0) assert.ok(trace.snapshots.some(s => s.meta.pFirstDetourAmount === 1));
    assert.deepEqual(trace.snapshots.at(-1)?.state, model.items);
  }
  const single = new LinkedListModel(Object.freeze([new SinglyListNode(8)]));
  const trace = new LinkedSnapshotRecorder(single.items);
  single.deleteAt(0, trace);
  const end = trace.snapshots.at(-1)!;
  assert.equal(end.meta.firstId, null);
  assert.equal(end.meta.lastId, null);
  assert.equal(end.meta.size, 0);
  assert.throws(() => single.deleteAt(0, new LinkedSnapshotRecorder()), RangeError);
});

test('clear exposes dangling first, last and local pointers until they are cleared', () => {
  const model = new LinkedListModel(Object.freeze([1, 2].map(v => new SinglyListNode(v))));
  const old = model.items;
  const trace = new LinkedSnapshotRecorder(old);
  model.clear(trace);
  const dangling = trace.snapshots.find(s => s.meta.firstDangling && s.meta.lastDangling)!;
  assert.equal(dangling.meta.firstId, old[0].id);
  assert.equal(dangling.meta.lastId, old[1].id);
  assert.equal(dangling.meta.firstTargetX, 360);
  assert.equal(dangling.meta.lastTargetX, 534);
  assert.ok(dangling.meta.ptrs?.some(p => p.label === 'p_delete' && p.dangling));
  assert.equal(dangling.state.length, 2);
  const reset = trace.snapshots.find(s => s.text === 'The size field is set to 0')!;
  assert.equal(reset.meta.firstId, null);
  assert.equal(reset.meta.lastId, null);
  assert.equal(reset.meta.size, 0);
  assert.deepEqual(reset.state, []);
  const empty = new LinkedSnapshotRecorder(model.items);
  model.clear(empty);
  assert.equal(empty.snapshots.at(-1)?.meta.size, 0);
  assert.ok(!empty.snapshots.some(s => s.meta.firstDangling || s.meta.lastDangling));
});

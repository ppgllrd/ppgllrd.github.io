import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { SchedulerState, SnapshotRecorder, TaskNode, UNINITIALIZED, schedulerModel, schedulerSnapshots } from './model';

test('enqueue creates a circular list and commits p_last after linking nodes', () => {
  const state = new SchedulerState([new TaskNode(1, 'one', 2)]);
  const model = schedulerModel(state);
  const rec = new SnapshotRecorder(state);
  model.enqueue(2, 'two', 3, rec);
  assert.deepEqual(model.state.items.map(t => t.name), ['one', 'two']);
  const steps = schedulerSnapshots(rec);
  const allocated = steps.find(s => s.text.includes('malloc reserves'))!;
  assert.equal(allocated.meta.nodes.at(-1)?.next, UNINITIALIZED);
  const commit = steps.find(s => s.text.includes('now points to p_node') && s.meta.redLast)!;
  assert.deepEqual(commit.state.items.map(t => t.name), ['one', 'two']);
  const nodes = steps.at(-1)!.meta.nodes;
  assert.equal(nodes[0].next, nodes[1].uid);
  assert.equal(nodes[1].next, nodes[0].uid);
});

test('first and traversal preserve state; run rotates and dequeue removes the first task', () => {
  const state = new SchedulerState([new TaskNode(1, 'one', 2), new TaskNode(2, 'two', 1)]);
  const model = schedulerModel(state);
  assert.equal(model.first(new SnapshotRecorder(state))?.name, 'one');
  assert.equal(model.size(new SnapshotRecorder(state)), 2);
  assert.deepEqual(model.printScheduler(new SnapshotRecorder(state)), ['#1:one(2)', '#2:two(1)']);
  assert.equal(model.state, state);
  assert.equal(model.runFirst(new SnapshotRecorder(state))?.name, 'one');
  assert.deepEqual(model.state.items.map(t => t.name), ['two', 'one']);
  assert.equal(model.dequeue(new SnapshotRecorder(model.state))?.name, 'two');
  assert.deepEqual(model.state.items.map(t => t.name), ['one']);
  assert.equal(model.dequeue(new SnapshotRecorder(model.state))?.name, 'one');
  assert.equal(model.state.items.length, 0);
});

test('clear exposes dangling pointers while freeing nodes and restores NULL', () => {
  const state = new SchedulerState([new TaskNode(1, 'one', 2), new TaskNode(2, 'two', 3)]);
  const model = schedulerModel(state);
  const recorder = new SnapshotRecorder(state);
  model.clear(recorder);
  assert.equal(model.state.items.length, 0);
  const steps = schedulerSnapshots(recorder);
  assert.ok(steps.some(s => s.meta.ptrs.some(p => p.forceDangling)));
  assert.ok(steps.some(s => s.meta.lastDangling));
  assert.equal(steps.at(-1)?.meta.lastUid, null);
  assert.equal(steps.at(-1)?.state.items.length, 0);
});

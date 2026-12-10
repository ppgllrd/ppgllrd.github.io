import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAlgoStruct } from './helpers/loadRuntime.mjs';

const AlgoStruct = loadAlgoStruct(['apps/singly/model.js', 'apps/singly/layout.js', 'apps/singly/adapter.js']);
const {
  EMPTY_SLL_ITEMS,
  SINGLY_VISUAL,
  SinglyLayout,
  SinglyLinkedListModel,
  SinglyListNode,
  SinglyListUtils,
  SinglySnapshotRecorder,
  getSinglySceneBounds,
  interpolateSinglyMeta
} = AlgoStruct.domains.singly;

function seedList(vals) {
  return Object.freeze(vals.map(v => new SinglyListNode(v)));
}

test('SinglyListUtils reports size, first, array, and ascending order accurately', () => {
  const sorted = seedList([5, 10, 10, 20]);
  assert.equal(SinglyListUtils.getSize(sorted), 4);
  assert.equal(SinglyListUtils.getFirst(sorted), 5);
  assert.deepEqual(SinglyListUtils.toArray(sorted), [5, 10, 10, 20]);
  assert.equal(SinglyListUtils.isSortedAscending(sorted), true);

  const unsorted = seedList([10, 5, 20]);
  assert.equal(SinglyListUtils.isSortedAscending(unsorted), false);
  assert.equal(SinglyListUtils.getSize(EMPTY_SLL_ITEMS), 0);
  assert.equal(SinglyListUtils.getFirst(EMPTY_SLL_ITEMS), null);
});

test('buildBaseNodes places nodes at exact originX/originY/step coordinates', () => {
  const model = new SinglyLinkedListModel(seedList([12, 24, 37]));
  const nodes = model.buildBaseNodes();
  assert.equal(SINGLY_VISUAL.struct.x, 205);
  assert.equal(SINGLY_VISUAL.struct.y, 155);
  assert.equal(nodes[0].x, 360);
  assert.equal(nodes[0].y, 155);
  assert.equal(nodes[1].x, 360 + SINGLY_VISUAL.node.step);
  assert.equal(nodes[2].x, 360 + SINGLY_VISUAL.node.step * 2);
  assert.equal(nodes[0].nextState, 'initialized');
  assert.equal(nodes[2].nextState, 'null');
});

test('prepend, append, insert, sortedInsert, set, get, and deleteAt maintain list integrity', () => {
  const model = new SinglyLinkedListModel(EMPTY_SLL_ITEMS);

  model.append(20, new SinglySnapshotRecorder(model.items));
  model.prepend(10, new SinglySnapshotRecorder(model.items));
  model.append(40, new SinglySnapshotRecorder(model.items));
  model.insert(2, 30, new SinglySnapshotRecorder(model.items));
  assert.deepEqual(SinglyListUtils.toArray(model.items), [10, 20, 30, 40]);

  model.sortedInsert(25, new SinglySnapshotRecorder(model.items));
  assert.deepEqual(SinglyListUtils.toArray(model.items), [10, 20, 25, 30, 40]);

  const got = model.get(2, new SinglySnapshotRecorder(model.items));
  assert.equal(got, 25);

  model.set(2, 27, new SinglySnapshotRecorder(model.items));
  assert.deepEqual(SinglyListUtils.toArray(model.items), [10, 20, 27, 30, 40]);

  const removed = model.deleteAt(1, new SinglySnapshotRecorder(model.items));
  assert.equal(removed, 20);
  assert.deepEqual(SinglyListUtils.toArray(model.items), [10, 27, 30, 40]);
});

test('prepend emits 4-phase Case B and Case A assignment steps with uninitialized new node', () => {
  const model = new SinglyLinkedListModel(seedList([15]));
  const rec = new SinglySnapshotRecorder(model.items);
  model.prepend(7, rec);

  const allocSnap = rec.snapshots.find(s => s.text.includes('p_next is uninitialized'));
  assert.ok(allocSnap);
  assert.equal(allocSnap.meta.pnode?.x, 360 - 100);
  assert.equal(allocSnap.meta.pnode?.y, 58);
  assert.equal(allocSnap.meta.nodes[0].nextState, 'uninitialized');

  const pNextWrite = rec.snapshots.find(s =>
    s.text.includes('The p_next field of the new node now points to the former first node')
  );
  assert.ok(pNextWrite);
  assert.equal(pNextWrite.meta.greenPFirst, true);
  assert.equal(pNextWrite.meta.redPNext.length, 1);

  const lastSnap = rec.snapshots[rec.snapshots.length - 1];
  assert.deepEqual(SinglyListUtils.toArray(lastSnap.state), [7, 15]);
});

test('deleteAt middle node generates detour bypass and smoothly interpolates straightening', () => {
  const model = new SinglyLinkedListModel(seedList([10, 20, 30]));
  const rec = new SinglySnapshotRecorder(model.items);
  model.deleteAt(1, rec);

  const detourSnap = rec.snapshots.find(s => s.meta.nodes.some(n => n.detourNext && n.detourAmount === 1));
  assert.ok(detourSnap, 'expected detourNext=true and detourAmount=1 during middle delete');

  const straightSnap = rec.snapshots.find(s => s.meta.nodes.some(n => n.detourNext && n.detourAmount === 0));
  assert.ok(straightSnap, 'expected detourAmount=0 straightening snapshot');

  const mid = interpolateSinglyMeta(detourSnap.meta, straightSnap.meta, 0.5);
  const prevMidNode = mid.nodes.find(n => n.detourAmount !== undefined);
  assert.ok(prevMidNode);
  assert.ok(Math.abs((prevMidNode.detourAmount ?? 0) - 0.5) < 1e-6);
});

test('length emits size box at exact coordinates and clear produces dangling pointers', () => {
  const model = new SinglyLinkedListModel(seedList([11, 22]));
  const lenRec = new SinglySnapshotRecorder(model.items);
  const count = model.length(lenRec);
  assert.equal(count, 2);

  const maxLenSnap = lenRec.snapshots.find(s => s.meta.lengthBox?.value === 2);
  assert.ok(maxLenSnap);
  assert.equal(maxLenSnap.meta.lengthBox?.x, 205);
  assert.equal(maxLenSnap.meta.lengthBox?.y, 225);

  const clrRec = new SinglySnapshotRecorder(model.items);
  model.clear(clrRec);
  assert.equal(model.items.length, 0);

  const danglingSnap = clrRec.snapshots.find(
    s => s.meta.firstDangling === true && s.meta.ptrs?.some(p => p.label === 'p_delete' && p.dangling)
  );
  assert.ok(danglingSnap, 'expected dangling p_first and p_delete after freeing head node');
});

test('SinglyLayout uses fitGlobalOnStart and keeps vertical/left bounds steady across operations', () => {
  assert.equal(SinglyLayout.cameraPolicy.fitGlobalOnStart, true);

  const runTrace = fn => {
    const model = new SinglyLinkedListModel(seedList([12, 24, 37, 45]));
    const rec = new SinglySnapshotRecorder(model.items);
    fn(model, rec);
    return rec.snapshots;
  };

  for (const [label, snaps] of [
    ['prepend', runTrace((m, r) => m.prepend(5, r))],
    ['append', runTrace((m, r) => m.append(60, r))],
    ['insert', runTrace((m, r) => m.insert(2, 30, r))],
    ['deleteAt', runTrace((m, r) => m.deleteAt(1, r))],
    ['get', runTrace((m, r) => m.get(2, r))],
    ['length', runTrace((m, r) => m.length(r))]
  ]) {
    const firstB = getSinglySceneBounds(snaps[0].meta);
    for (let i = 1; i < snaps.length; i++) {
      const b = getSinglySceneBounds(snaps[i].meta);
      assert.equal(b.minX, firstB.minX, `${label} snap ${i}: minX shifted`);
      assert.equal(b.minY, firstB.minY, `${label} snap ${i}: minY shifted`);
      assert.equal(b.maxY, firstB.maxY, `${label} snap ${i}: maxY shifted`);
    }
  }
});

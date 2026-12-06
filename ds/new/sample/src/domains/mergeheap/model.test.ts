import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { CORE_THEMES } from '../../core/themes';
import { MergeHeapSceneCompiler } from './adapter';
import { MergeHeapLayout } from './layout';
import { heapFactory, heapIds, heapRecorder, mergeHeapSnapshots, singleton, type HeapKind, type HeapNode } from './model';

for (const kind of ['leftist', 'maxiphobic'] as const) {
  test(`${kind} preserves heap order and weights across inserts, merges, and deletions`, () => {
    const heap = heapFactory(kind), rec = heapRecorder(kind);
    for (const value of [8, 3, 10, 3, 1, 25, -5, 6, 9]) heap.insert(value, rec);
    const other = heapFactory(kind);
    for (const value of [2, 11, -7, 4]) other.insert(value, rec);
    heap.root = heap.mergeWithSteps(heap.root, other.root, rec, { tree2Ids: heapIds(kind, other.root) });
    const check = (node: HeapNode | null): number => {
      if (!node) return 0;
      assert.equal(typeof node.val, 'number');
      if (node.left) assert.ok(node.val <= node.left.val);
      if (node.right) assert.ok(node.val <= node.right.val);
      const left = check(node.left), right = check(node.right);
      assert.equal(node.weight, 1 + left + right);
      if (kind === 'leftist') assert.ok(left >= right);
      return 1 + left + right;
    };
    check(heap.root);
    const result: number[] = [];
    while (heap.root) {
      result.push(heap.deleteMin(rec)!);
      check(heap.root);
    }

    assert.deepEqual(result, [-7, -5, 1, 2, 3, 3, 4, 6, 8, 9, 10, 11, 25]);
    assert.equal(heap.deleteMin(rec), null);
  });

  test(`${kind} compiles merge frames in both views and themes`, () => {
    const heap = heapFactory(kind), rec = heapRecorder(kind);
    for (const value of [6, 2, 9, 4]) heap.insert(value, rec);
    const second = singleton(kind, 3);
    heap.root = heap.mergeWithSteps(heap.root, second, rec, { tree2Ids: heapIds(kind, second) });
    assert.ok(rec.snapshots.some(s => s.roots.length > 1));
    for (const opts of [{ structView: false, showNulls: true }, { structView: true, showNulls: true }]) {
      for (const snapshot of mergeHeapSnapshots(rec)) {
        const resolved = MergeHeapLayout.resolve(snapshot, opts);
        const bounds = MergeHeapLayout.getBounds(resolved, opts);
        assert.ok(Number.isFinite(bounds.minX) && Number.isFinite(bounds.maxY));
        for (const theme of Object.values(CORE_THEMES)) {
          const scene = MergeHeapSceneCompiler.compile({ snapA: { ...snapshot, resolved }, snapB: null, t: 1,
            rawMorphProgress: 1, playbackState: 'IDLE', theme, viewOpts: opts, hoveredRecordId: null, dimGroupIds: null });
          assert.equal(new Set(scene.records.map(r => r.id)).size, scene.records.length);
          assert.ok(scene.records.every(r => Number.isFinite(r.x) && Number.isFinite(r.y)));
        }

      }
    }
  });
}

test('leftist swap and unfocused trees retain their visual cues', () => {
  const first = singleton('leftist', 1), second = singleton('leftist', 2), rec = heapRecorder('leftist');
  rec.emit([first, second], { focusIndices: [0], shouldFit: true, swapNodeIds: new Set([first.id]), speedScale: 2.6, pause: 0.3 });
  const step = mergeHeapSnapshots(rec).at(-1)!;
  assert.equal(step.speedScale, 2.6);
  assert.equal(step.pauseSeconds, 0.3);
  const opts = { structView: false, showNulls: false };
  const bounds = MergeHeapLayout.getBounds(MergeHeapLayout.resolve(step, opts), opts);
  assert.ok(bounds.maxX < 100);
  const scene = MergeHeapSceneCompiler.compile({ snapA: { ...step, resolved: MergeHeapLayout.resolve(step, opts) },
    snapB: null, t: 1, rawMorphProgress: 1, playbackState: 'IDLE', theme: CORE_THEMES.light,
    viewOpts: opts, hoveredRecordId: null, dimGroupIds: null });
  assert.equal(scene.records.find(record => record.id === `node:${second.id}`)?.fill, CORE_THEMES.light.HEAP_INACTIVE_FILL);
  assert.equal(scene.connectors.filter(connector => connector.id.startsWith(`swap:${first.id}:`)).length, 2);
});

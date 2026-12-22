import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { CORE_THEMES } from '../../core/themes';
import { QueueSceneCompiler } from './adapter';
import { QueueLayout } from './layout';
import { EMPTY_STATE, QueueUtils, SnapshotRecorder, V, queueModel, queueSnapshots } from './model';

test('enqueue and dequeue preserve FIFO order and both endpoint updates', () => {
  const queue = queueModel(EMPTY_STATE), rec = new SnapshotRecorder();
  queue.enqueue(3, rec);
  queue.enqueue(7, rec);
  assert.deepEqual(QueueUtils.toArray(queue.state), [3, 7]);
  assert.equal(queue.first(rec), 3);
  assert.equal(queue.dequeue(rec), 3);
  assert.equal(queue.dequeue(rec), 7);
  assert.equal(QueueUtils.getSize(queue.state), 0);
  assert.ok(rec.snapshots.some(s => s.flashNew.length > 0));
  assert.ok(rec.snapshots.some(s => s.redStruct.includes('first')));
  assert.ok(rec.snapshots.some(s => s.redStruct.includes('last')));
  assert.ok(rec.snapshots.some(s => s.crossNodes.length > 0));
});

test('queue scenes compile each step and keep independent first and last arrows', () => {
  const queue = queueModel(EMPTY_STATE), rec = new SnapshotRecorder();
  queue.enqueue(3, rec); queue.enqueue(7, rec); queue.dequeue(rec); queue.clear(rec);
  const opts = {};
  const snaps = queueSnapshots(rec).map(s => ({ ...s, resolved: QueueLayout.resolve(s, opts) }));
  for (let i = 0; i < snaps.length; i++) for (const theme of [CORE_THEMES.light, CORE_THEMES.dark]) {
    const scene = QueueSceneCompiler.compile({
      snapA: snaps[i], snapB: snaps[i + 1] ?? null, t: 0.5, rawMorphProgress: 0.5,
      playbackState: 'MORPH', theme, viewOpts: opts, hoveredRecordId: null, dimGroupIds: null
    });
    for (const connector of scene.connectors) {
      assert.ok([connector.x1, connector.y1, connector.x2, connector.y2].every(Number.isFinite));
    }
    assert.ok(scene.records.some(r => r.id === 'last-box' && r.y === V.structY + V.cell));
  }
  const both = snaps.find(s => s.meta.firstId !== null && s.meta.lastId !== null && s.meta.nodes.length === 2)!;
  const scene = QueueSceneCompiler.compile({
    snapA: both, snapB: null, t: 0, rawMorphProgress: 0,
    playbackState: 'IDLE', theme: CORE_THEMES.light, viewOpts: opts, hoveredRecordId: null, dimGroupIds: null
  });
  assert.ok(scene.connectors.some(c => c.id === 'top-arrow'));
  assert.ok(scene.connectors.some(c => c.id === 'last-arrow' && c.route === 'viaArrow'));
});

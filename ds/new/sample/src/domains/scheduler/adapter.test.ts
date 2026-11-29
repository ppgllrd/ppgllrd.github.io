import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { CORE_THEMES } from '../../core/themes';
import { SchedulerSceneCompiler } from './adapter';
import { SchedulerLayout } from './layout';
import { SchedulerState, SnapshotRecorder, TaskNode, schedulerModel, schedulerSnapshots } from './model';

test('every scheduler operation compiles between snapshots in both themes', () => {
  const state = new SchedulerState([new TaskNode(1, 'one', 2), new TaskNode(2, 'two', 3)]);
  const actions = [
    (m: ReturnType<typeof schedulerModel>, r: SnapshotRecorder) => m.enqueue(3, 'three', 1, r),
    (m: ReturnType<typeof schedulerModel>, r: SnapshotRecorder) => m.first(r),
    (m: ReturnType<typeof schedulerModel>, r: SnapshotRecorder) => m.dequeue(r),
    (m: ReturnType<typeof schedulerModel>, r: SnapshotRecorder) => m.size(r),
    (m: ReturnType<typeof schedulerModel>, r: SnapshotRecorder) => m.printScheduler(r),
    (m: ReturnType<typeof schedulerModel>, r: SnapshotRecorder) => m.runFirst(r),
    (m: ReturnType<typeof schedulerModel>, r: SnapshotRecorder) => m.clear(r)
  ];
  for (const action of actions) {
    const model = schedulerModel(state), recorder = new SnapshotRecorder(state);
    action(model, recorder);
    const snapshots = schedulerSnapshots(recorder).map(s => ({ ...s, resolved: SchedulerLayout.resolve(s, {}) }));
    for (let i = 0; i < snapshots.length; i++) {
      for (const theme of [CORE_THEMES.light, CORE_THEMES.dark]) {
        const scene = SchedulerSceneCompiler.compile({
          snapA: snapshots[i], snapB: snapshots[i + 1] ?? null, t: 0.5, rawMorphProgress: 0.5,
          playbackState: 'MORPH', theme, viewOpts: {}, hoveredRecordId: null, dimGroupIds: null
        });
        assert.ok(scene.pointers.some(p => p.id === 'last'));
        assert.ok(scene.records.every(r => Number.isFinite(r.x) && Number.isFinite(r.y)));
      }
    }
  }
});

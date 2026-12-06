import type { TraceSnapshot } from '../../core/types';
import { SchedulerModel, SchedulerState, SnapshotRecorder, type SchedulerMeta } from './source';

export { EMPTY_STATE, SchedulerModel, SchedulerState, SchedulerUtils, SnapshotRecorder, TaskNode, UNINITIALIZED, V } from './source';
export type { SchedulerMeta, SchedulerPointer, SchedulerVisualNode } from './source';

export function schedulerModel(state: SchedulerState): SchedulerModel {
  const model = new SchedulerModel();
  model.state = state;
  return model;
}

export function schedulerSnapshots(recorder: SnapshotRecorder): TraceSnapshot<SchedulerState, SchedulerMeta>[] {
  return recorder.snapshots.map(snapshot => ({
    state: snapshot.statsState, meta: snapshot, text: snapshot.text, pause: snapshot.pause,
    visualOnly: snapshot.visualOnly, keepStatus: snapshot.keepStatus
  }));
}

import type { TraceSnapshot } from '../../core/types';
import { LinkedQueueModel, SnapshotRecorder, type LinkedQueueState, type QueueMeta } from './source';
export { EMPTY_STATE, LinkedQueueModel, LinkedQueueState, QueueItem, QueueUtils, SnapshotRecorder, UNINITIALIZED, V } from './source';
export type { QueueMeta, QueuePointer } from './source';

export function queueModel(state: LinkedQueueState): LinkedQueueModel {
  const model = new LinkedQueueModel();
  model.state = state;
  return model;
}
export function queueSnapshots(recorder: SnapshotRecorder): TraceSnapshot<LinkedQueueState, QueueMeta>[] {
  return recorder.snapshots.map(snapshot => ({
    state: snapshot.statsState, meta: snapshot, text: snapshot.text, pause: snapshot.pause,
    visualOnly: snapshot.visualOnly, keepStatus: snapshot.keepStatus
  }));
}

import type { TraceSnapshot } from '../../core/types';
import { LinkedStackModel, SnapshotRecorder, type LinkedStackState, type StackMeta } from './source';
export { EMPTY_STATE, LinkedStackModel, LinkedStackState, StackItem, StackUtils, SnapshotRecorder, UNINITIALIZED, V } from './source';
export type { StackMeta, StackPointer, StackVisualNode } from './source';

export function stackModel(state: LinkedStackState): LinkedStackModel {
  const model = new LinkedStackModel();
  model.state = state;
  return model;
}

export function stackSnapshots(recorder: SnapshotRecorder): TraceSnapshot<LinkedStackState, StackMeta>[] {
  return recorder.snapshots.map(snapshot => ({
    state: snapshot.statsState, meta: snapshot, text: snapshot.text, pause: snapshot.pause,
    visualOnly: snapshot.visualOnly, keepStatus: snapshot.keepStatus
  }));
}

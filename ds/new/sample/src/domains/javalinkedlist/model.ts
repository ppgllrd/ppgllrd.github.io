import type { TraceSnapshot } from '../../core/types';
import { LinkedListModel, SnapshotRecorder, type LinkedListState, type JavaListMeta } from './source';
export { EMPTY_STATE, LinkedListModel, LinkedListState, ListItem, ListUtils, SnapshotRecorder, UNINITIALIZED, V } from './source';
export type { JavaListMeta } from './source';

export function listModel(state: LinkedListState): LinkedListModel {
  const model = new LinkedListModel();
  model.state = state;
  return model;
}
export function listSnapshots(recorder: SnapshotRecorder): TraceSnapshot<LinkedListState, JavaListMeta>[] {
  return recorder.snapshots.map(snapshot => ({
    state: snapshot.statsState, meta: snapshot, text: snapshot.text, pause: snapshot.pause,
    visualOnly: snapshot.visualOnly, keepStatus: snapshot.keepStatus
  }));
}

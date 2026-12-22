import type { TraceSnapshot } from '../../core/types';
import { MinHeap, SnapshotRecorder, type HeapRawSnapshot, type HeapState } from './source';

export { EMPTY_HEAP, HeapItem, HeapUtils, MinHeap, SnapshotRecorder } from './source';
export type { HeapRawSnapshot, HeapRole, HeapState } from './source';

export function heapModel(state: HeapState): MinHeap {
  const model = new MinHeap();
  model.heap = state;
  return model;
}

export function heapSnapshots(recorder: SnapshotRecorder): TraceSnapshot<HeapState, HeapRawSnapshot>[] {
  return recorder.snapshots.map(snapshot => ({
    state: snapshot.heap, meta: snapshot, text: snapshot.text ?? '', pause: snapshot.pause,
    visualOnly: false, keepStatus: false
  }));
}

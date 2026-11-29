import type { TraceSnapshot } from '../../core/types';
import { ArrayQueueModel, type ArrayQueueSnapshot } from './source';
export { ArrayQueueModel, BASE } from './source';
export type { ArrayQueueSnapshot } from './source';
export interface ArrayQueueState {
  readonly capacity: number; readonly storage: readonly (number | null)[];
  readonly first: number; readonly last: number; readonly size: number;
}
export function arrayQueueState(capacity = 6, storage: readonly (number | null)[] = [], first = 0, last = capacity - 1, size = 0): ArrayQueueState {
  if (!Number.isInteger(capacity) || capacity < 1 || size < 0 || size > capacity ||
    first < 0 || first >= capacity || last < 0 || last >= capacity) throw new RangeError('Invalid circular queue state');
  return Object.freeze({ capacity, first, last, size,
    storage: Object.freeze(Array.from({ length: capacity }, (_, i) => storage[i] ?? null)) });
}
export function queueValues(state: ArrayQueueState): (number | null)[] {
  return Array.from({ length: state.size }, (_, i) => state.storage[(state.first + i) % state.capacity]);
}
export function arrayQueueModel(state: ArrayQueueState): ArrayQueueModel { return new ArrayQueueModel(state); }
export function arrayQueueSnapshots(snapshots: ArrayQueueSnapshot[]): TraceSnapshot<ArrayQueueState, ArrayQueueSnapshot>[] {
  return snapshots.map(meta => ({
    state: arrayQueueState(meta.capacity, meta.storage, meta.first, meta.last, meta.size),
    meta, text: meta.text, pause: Boolean(meta.pause), visualOnly: meta.visualOnly, keepStatus: false
  }));
}

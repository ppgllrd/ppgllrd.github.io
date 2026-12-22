import type { TraceSnapshot } from '../../core/types';
import { ArrayStackModel, type ArrayStackSnapshot } from './source';
export { ArrayStackModel, BASE } from './source';
export type { ArrayStackCell, ArrayStackGhost, ArrayStackPointer, ArrayStackSnapshot } from './source';

export interface ArrayStackState { readonly values: readonly number[]; readonly capacity: number; }
export function arrayStackState(values: readonly number[] = [], capacity = 6): ArrayStackState {
  if (!Number.isInteger(capacity) || capacity < 1 || values.length > capacity) throw new RangeError('Invalid array capacity');
  return Object.freeze({ values: Object.freeze([...values]), capacity });
}
export function arrayStackModel(state: ArrayStackState): ArrayStackModel {
  return new ArrayStackModel(state.values, state.capacity);
}
export function arrayStackSnapshots(snapshots: ArrayStackSnapshot[]): TraceSnapshot<ArrayStackState, ArrayStackSnapshot>[] {
  return snapshots.map(meta => ({
    state: arrayStackState(meta.values, meta.capacity),
    meta, text: meta.text, pause: Boolean(meta.pause), visualOnly: meta.visualOnly, keepStatus: false
  }));
}

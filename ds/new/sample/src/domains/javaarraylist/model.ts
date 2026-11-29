import type { TraceSnapshot } from '../../core/types';
import { JavaArrayListModel, type JavaArrayListSnapshot, type Value } from './source';
export { JavaArrayListModel, BASE } from './source';
export type { JavaArrayListSnapshot, Item, Pointer, Iterator, RefArrow, Value } from './source';
export interface JavaArrayListState { readonly values: readonly number[]; readonly capacity: number; readonly storage: readonly Value[]; }
export function javaArrayListState(values: readonly number[] = [], capacity = 6, storage: readonly Value[] = []): JavaArrayListState {
  if (!Number.isInteger(capacity) || capacity < 1 || values.length > capacity) throw new RangeError('Invalid array capacity');
  return Object.freeze({ values: Object.freeze([...values]), capacity,
    storage: Object.freeze(Array.from({ length: capacity }, (_, i) => values[i] ?? storage[i] ?? '?')) });
}
export function javaArrayListModel(state: JavaArrayListState): JavaArrayListModel { return new JavaArrayListModel(state); }
export function javaArrayListSnapshots(snapshots: JavaArrayListSnapshot[]): TraceSnapshot<JavaArrayListState, JavaArrayListSnapshot>[] {
  return snapshots.map(meta => ({
    state: javaArrayListState(meta.values, meta.capacity, meta.logicalStorage),
    meta, text: meta.text, pause: Boolean(meta.pause), visualOnly: meta.visualOnly, keepStatus: false
  }));
}

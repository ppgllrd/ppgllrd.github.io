export class HeapItem {
  constructor(val: number, id?: number);
  readonly id: number;
  readonly val: number;
}
export type HeapState = readonly HeapItem[];
export type HeapRole = 'DEFAULT' | 'NEW' | 'SELECTED' | 'COMPARING' | 'SATISFIED' | 'HEAPIFIED' | 'DELETE';
export interface HeapRawSnapshot {
  heap: HeapState;
  highlights: Map<number, HeapRole>;
  activeEdges: Array<[number, number]>;
  heapifiedSet: Set<number> | null;
  activeSubtree: Set<number> | null;
  levelMap: Map<number, number> | null;
  arrows: Array<{ from: number; to: number }>;
  text: string | null;
  pause: boolean;
}
export const EMPTY_HEAP: HeapState;
export const HeapUtils: {
  parent(index: number): number; left(index: number): number; right(index: number): number;
  getCount(heap: HeapState): number; getHeight(heap: HeapState): number; getMin(heap: HeapState): number | null;
  getTraversals(heap: HeapState): { array: number[]; inorder: number[]; preorder: number[]; postorder: number[] };
};
export class SnapshotRecorder {
  constructor(initialHeap?: HeapState, text?: string | null);
  snapshots: HeapRawSnapshot[];
  emit(heap: HeapState, options?: Partial<Omit<HeapRawSnapshot, 'heap'>>): void;
}
export class MinHeap {
  heap: HeapState;
  insert(value: number, recorder: SnapshotRecorder): void;
  extractMin(recorder: SnapshotRecorder): number | null;
  minimum(recorder: SnapshotRecorder): number | null;
  buildHeap(values: number[], recorder: SnapshotRecorder): void;
  visualizeArrayMapping(recorder: SnapshotRecorder): void;
}

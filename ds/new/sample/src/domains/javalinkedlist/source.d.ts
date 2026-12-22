import type { StackVisualNode } from '../linkedstack/model';
import type { QueueMeta, QueuePointer } from '../linkedqueue/model';
export const V: Readonly<{ cell: number; nodeW: number; gap: number; step: number; originX: number;
  originY: number; upY: number; downY: number; elemOffsetY: number; structX: number; structY: number;
  ptrW: number; ptrH: number; detourOffset: number; auxYOffset: number }>;
export const UNINITIALIZED: '__UNINITIALIZED__';
export class ListItem {
  constructor(value: number, id?: number);
  readonly value: number;
  readonly id: number;
}
export class LinkedListState {
  constructor(items?: readonly ListItem[]);
  readonly items: readonly ListItem[];
}
export const EMPTY_STATE: LinkedListState;
export const ListUtils: {
  getSize(state: LinkedListState): number;
  getFirst(state: LinkedListState): number | null;
  getLast(state: LinkedListState): number | null;
  toArray(state: LinkedListState): number[];
};
export interface JavaListMeta extends Omit<QueueMeta, 'statsState'> {
  statsState: LinkedListState;
  iterator: Omit<QueuePointer, 'label'> | null;
  redIterator?: boolean; greenIterator?: boolean; flashIterator?: boolean; crossIterator?: boolean;
  pnodeOverArrow?: boolean;
}
export class SnapshotRecorder {
  constructor(initialState?: LinkedListState);
  snapshots: JavaListMeta[];
  emit(text: string, nodes: StackVisualNode[], extra?: Partial<JavaListMeta>): void;
}
export class LinkedListModel {
  state: LinkedListState;
  buildNodes(items?: readonly ListItem[], y?: number, shift?: number): StackVisualNode[];
  append(value: number, recorder: SnapshotRecorder): void;
  prepend(value: number, recorder: SnapshotRecorder): void;
  insert(index: number, value: number, recorder: SnapshotRecorder): void;
  get(index: number, recorder: SnapshotRecorder): number;
  set(index: number, value: number, recorder: SnapshotRecorder): void;
  del(index: number, recorder: SnapshotRecorder): number;
  iterate(recorder: SnapshotRecorder): number[];
  clear(recorder: SnapshotRecorder): void;
}

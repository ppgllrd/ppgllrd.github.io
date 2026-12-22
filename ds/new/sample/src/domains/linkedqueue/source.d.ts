import type { StackMeta, StackVisualNode, StackPointer } from '../linkedstack/model';
export const V: Readonly<{ cell: number; nodeW: number; gap: number; step: number; originX: number;
  originY: number; upY: number; downY: number; elemOffsetY: number; structX: number; structY: number;
  ptrW: number; ptrH: number; detourOffset: number; auxYOffset: number }>;
export const UNINITIALIZED: '__UNINITIALIZED__';
export class QueueItem {
  constructor(value: number, id?: number);
  readonly value: number;
  readonly id: number;
}
export class LinkedQueueState {
  constructor(items?: readonly QueueItem[]);
  readonly items: readonly QueueItem[];
}
export const EMPTY_STATE: LinkedQueueState;
export const QueueUtils: {
  getSize(state: LinkedQueueState): number;
  getFirst(state: LinkedQueueState): number | null;
  getLast(state: LinkedQueueState): number | null;
  toArray(state: LinkedQueueState): number[];
};
export interface QueuePointer extends Omit<StackPointer, 'target' | 'label'> {
  label: string;
  target: number | null | typeof UNINITIALIZED;
  nullAlpha?: number;
}
export interface QueueMeta extends Omit<StackMeta, 'topId' | 'statsState'> {
  firstId: number | null;
  lastId: number | null;
  ptrs: QueuePointer[];
  statsState: LinkedQueueState;
  redPtrs: string[]; greenPtrs: string[]; flashPtrs: string[]; crossPtrs: string[];
  overArrowNodeIds: number[];
  detourFirst?: boolean; firstDetourAmount?: number; firstTipX?: number; firstTipY?: number;
  straightLastArrow?: boolean; keepCurvedLastArrow?: boolean;
  lastMidX?: number; lastMidY?: number; lastTipX?: number; lastTipY?: number;
}
export class SnapshotRecorder {
  constructor(initialState?: LinkedQueueState);
  snapshots: QueueMeta[];
  emit(text: string, nodes: StackVisualNode[], extra?: Partial<QueueMeta>): void;
}
export class LinkedQueueModel {
  state: LinkedQueueState;
  buildNodes(items?: readonly QueueItem[], y?: number, shift?: number): StackVisualNode[];
  enqueue(value: number, recorder: SnapshotRecorder): void;
  dequeue(recorder: SnapshotRecorder): number;
  first(recorder: SnapshotRecorder): number;
  clear(recorder: SnapshotRecorder): void;
}

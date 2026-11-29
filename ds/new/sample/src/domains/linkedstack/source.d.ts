export const V: Readonly<{ cell: number; nodeW: number; gap: number; step: number; originX: number;
  originY: number; upY: number; elemOffsetY: number; structX: number; structY: number;
  ptrW: number; ptrH: number; detourOffset: number }>;
export const UNINITIALIZED: '__UNINITIALIZED__';
export class StackItem {
  constructor(value: number, id?: number);
  readonly value: number;
  readonly id: number;
}
export class LinkedStackState {
  constructor(items?: readonly StackItem[]);
  readonly items: readonly StackItem[];
}
export const EMPTY_STATE: LinkedStackState;
export const StackUtils: {
  getSize(state: LinkedStackState): number;
  getTop(state: LinkedStackState): number | null;
  getBottom(state: LinkedStackState): number | null;
  toArray(state: LinkedStackState): number[];
};
export interface StackVisualNode {
  id: number;
  e: number;
  x: number;
  y: number;
  next: number | null | typeof UNINITIALIZED;
  alpha?: number;
  nextTipX?: number;
  nextTipY?: number;
  detourAmount?: number;
  detourNext?: boolean;
}
export interface StackPointer {
  x: number; y: number; target: number | null; label?: string; alpha?: number; tipX?: number; tipY?: number;
}
export interface StackMeta {
  nodes: StackVisualNode[];
  topId: number | null;
  size: number;
  pnode: StackPointer | null;
  statsState: LinkedStackState;
  redStruct: string[]; greenStruct: string[]; flashStruct: string[];
  redNext: number[]; greenNext: number[]; flashNext?: number;
  redElement: number[]; greenElement: number[]; flashElement: number[];
  redPNode?: boolean; greenPNode?: boolean; flashPNode?: boolean; flashPNodeCross?: boolean;
  flashNew: number[]; crossNodes: number[];
  detourTop?: boolean; topDetourAmount?: number; topTipX?: number; topTipY?: number;
  text: string; visualOnly: boolean; keepStatus: boolean; pause: boolean;
}
export class SnapshotRecorder {
  constructor(initialState?: LinkedStackState);
  snapshots: StackMeta[];
  emit(text: string, nodes: StackVisualNode[], extra?: Partial<StackMeta>): void;
}
export class LinkedStackModel {
  state: LinkedStackState;
  buildNodes(items?: readonly StackItem[], y?: number, shift?: number): StackVisualNode[];
  push(value: number, recorder: SnapshotRecorder): void;
  pop(recorder: SnapshotRecorder): number | null;
  getTop(recorder: SnapshotRecorder): number | null;
  clear(recorder: SnapshotRecorder): void;
}

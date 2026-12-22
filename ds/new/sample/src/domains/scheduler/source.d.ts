export const V: Readonly<{
  nodeW: number; nodeH: number; taskW: number; ptrCellW: number; gap: number; step: number;
  originX: number; originY: number; pointerX: number; pointerY: number;
  ptrBoxW: number; ptrBoxH: number; lastBoxW: number; lastBoxH: number;
}>;
export const UNINITIALIZED: '__UNINITIALIZED__';
export class TaskNode {
  constructor(id: number, name: string, quantum: number, uid?: number);
  readonly uid: number;
  readonly id: number;
  readonly name: string;
  readonly quantum: number;
}
export class SchedulerState {
  constructor(items?: readonly TaskNode[]);
  readonly items: readonly TaskNode[];
}
export const EMPTY_STATE: SchedulerState;
export const SchedulerUtils: {
  getSize(state: SchedulerState): number;
  getFirst(state: SchedulerState): TaskNode | null;
  getLast(state: SchedulerState): TaskNode | null;
  getTotalQuantum(state: SchedulerState): number;
  toArray(state: SchedulerState): string[];
};
export interface SchedulerVisualNode {
  uid: number; id: number; name: string; quantum: number; x: number; y: number;
  next: number | null | typeof UNINITIALIZED; alpha?: number;
  danglingNext?: boolean; nextTargetX?: number; nextTargetY?: number;
  nextTipX?: number; nextTipY?: number; nextTargetNodeY?: number;
  nextWrapOverride?: boolean; nextGrowAlpha?: number; nextFadeInAlpha?: number;
  oldWrapTip?: { x: number; y: number; nodeY: number; dangling: boolean } | null; oldWrapAlpha?: number;
}
export interface SchedulerPointer {
  label: string; target: number | null | typeof UNINITIALIZED; x: number; y: number;
  targetX?: number; targetY?: number; forceDangling?: boolean; alpha?: number;
  dotAlpha?: number; tipX?: number; tipY?: number;
}
export interface SchedulerScalar {
  label: string; value: number; x: number; y: number; width?: number; height?: number; alpha?: number;
}
export interface SchedulerCopy {
  label: string; task: Pick<TaskNode, 'id' | 'name' | 'quantum'>;
  x: number; y: number; taskX?: number; taskY?: number; alpha?: number;
}
export interface SchedulerMeta {
  nodes: SchedulerVisualNode[]; ptrs: SchedulerPointer[]; scalars: SchedulerScalar[];
  lastUid: number | null; pLastBoxX?: number; pLastBoxY?: number;
  pLastAnchor?: { x: number; y: number }; lastTarget?: { x: number; y: number };
  lastTipX?: number; lastTipY?: number; lastDangling?: boolean;
  ghost?: Record<number, { x: number; y: number }>; copy?: SchedulerCopy | null; message?: string;
  redLast?: boolean; greenLast?: boolean; flashLast?: boolean; flashNext?: number;
  redPtrs: string[]; greenPtrs: string[]; flashPtrs: string[]; crossPtrs: string[];
  redNext: number[]; greenNext: number[]; flashNodes: number[]; flashTaskFields: number[];
  crossNodes: number[]; flashScalars: string[]; crossScalars: string[]; crossCopy?: boolean;
}
export interface SchedulerRawSnapshot extends SchedulerMeta {
  statsState: SchedulerState; text: string; pause: boolean; visualOnly: boolean; keepStatus: boolean;
}
export class SnapshotRecorder {
  constructor(state?: SchedulerState);
  snapshots: SchedulerRawSnapshot[];
  emit(text: string, nodes: SchedulerVisualNode[], extra?: Partial<SchedulerRawSnapshot>): void;
}
export class SchedulerModel {
  constructor();
  state: SchedulerState;
  buildNodes(items?: readonly TaskNode[], y?: number, shift?: number): SchedulerVisualNode[];
  enqueue(id: number, name: string, quantum: number, recorder: SnapshotRecorder): void;
  first(recorder: SnapshotRecorder): TaskNode | null;
  dequeue(recorder: SnapshotRecorder): TaskNode | null;
  size(recorder: SnapshotRecorder): number;
  printScheduler(recorder: SnapshotRecorder): string[];
  runFirst(recorder: SnapshotRecorder): TaskNode | null;
  clear(recorder: SnapshotRecorder): void;
}

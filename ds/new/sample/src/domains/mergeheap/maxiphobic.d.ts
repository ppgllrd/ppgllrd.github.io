import type { HeapEngine, HeapNode, HeapRecorder, HeapSnapshot, NodeId } from './types';
export class Node implements HeapNode {
  constructor(value: number, left?: HeapNode | null, right?: HeapNode | null, id?: NodeId);
  readonly id: NodeId; readonly val: number | string; readonly weight: number; readonly left: HeapNode | null;
  readonly right: HeapNode | null; readonly isEmptySlot: boolean; readonly unassignedLeft: boolean; readonly unassignedRight: boolean;
}
export const TreeUtils: { collectIds(node: HeapNode | null, set?: Set<NodeId>): Set<NodeId> };
export class SnapshotRecorder implements HeapRecorder {
  constructor(roots?: HeapNode[], statsRoot?: HeapNode | null, text?: string | null);
  snapshots: HeapSnapshot[];
  emit(roots: (HeapNode | null)[], options?: Partial<HeapSnapshot> & { pause?: number }): void;
}
export class MaxiphobicHeap implements HeapEngine {
  root: HeapNode | null;
  insert(value: number, recorder: HeapRecorder, prefix?: string): HeapNode;
  deleteMin(recorder: HeapRecorder): number | null;
  minimum(recorder: HeapRecorder): number | null;
  mergeWithSteps(a: HeapNode | null, b: HeapNode | null, recorder: HeapRecorder, options?: {
    tree2Ids?: Set<NodeId>; statsRoot?: HeapNode | null; shouldFit?: boolean; speedScale?: number; msgPrefix?: string;
  }): HeapNode | null;
}

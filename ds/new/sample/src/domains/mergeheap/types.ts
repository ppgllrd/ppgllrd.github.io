export type NodeId = number | string;
export interface HeapNode {
  readonly id: NodeId; readonly val: number | string; readonly weight: number;
  readonly left: HeapNode | null; readonly right: HeapNode | null;
  readonly isEmptySlot: boolean; readonly unassignedLeft: boolean; readonly unassignedRight: boolean;
}
export interface HeapSnapshot {
  roots: HeapNode[]; rootDepths: number[]; statsRoot: HeapNode | null; highlights: Map<NodeId, string>;
  tree2Ids: Set<NodeId>; weightHighlights: Set<NodeId>; slotLabels: Map<NodeId, string>;
  swapNodeIds?: Set<NodeId>; violationNull?: { nodeId: NodeId; side: 'L' | 'R' } | null; pathIds?: NodeId[];
  focusIndices: number[] | null; activeIds: Set<NodeId> | null; shouldFit: boolean; speedScale: number;
  text: string | null; pause: number;
}
export interface HeapRecorder {
  snapshots: HeapSnapshot[];
  emit(roots: (HeapNode | null)[], options?: Partial<HeapSnapshot> & { pause?: number }): void;
}
export interface HeapEngine {
  root: HeapNode | null;
  insert(value: number, recorder: HeapRecorder, prefix?: string): HeapNode;
  deleteMin(recorder: HeapRecorder): number | null;
  minimum(recorder: HeapRecorder): number | null;
  mergeWithSteps(a: HeapNode | null, b: HeapNode | null, recorder: HeapRecorder, options?: {
    tree2Ids?: Set<NodeId>; statsRoot?: HeapNode | null; shouldFit?: boolean; speedScale?: number; msgPrefix?: string;
  }): HeapNode | null;
}

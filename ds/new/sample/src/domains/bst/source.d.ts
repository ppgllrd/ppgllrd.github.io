import type { AVLHighlightKey, AVLTraceMeta } from '../avl/model';

export interface BSTNode {
  readonly value: number;
  readonly left: BSTNode | null;
  readonly right: BSTNode | null;
  readonly id: number;
}

export interface BSTSnapshot {
  root: BSTNode | null;
  highlights: Map<number, AVLHighlightKey>;
  pathIds: number[];
  floating: AVLTraceMeta['floating'];
  activeNull: AVLTraceMeta['activeNull'];
  arrows: AVLTraceMeta['arrows'];
  transfer: AVLTraceMeta['transfer'];
  sequence: number[] | null;
  text: string | null;
  pause: boolean;
}

export class SnapshotRecorder {
  constructor(root?: BSTNode | null, text?: string | null);
  snapshots: BSTSnapshot[];
}

export class BinarySearchTree {
  root: BSTNode | null;
  insert(value: number, recorder: SnapshotRecorder): boolean;
  delete(value: number, recorder: SnapshotRecorder): boolean;
  search(value: number, recorder: SnapshotRecorder): boolean;
  findMin(recorder: SnapshotRecorder): number | null;
  findMax(recorder: SnapshotRecorder): number | null;
  inOrder(recorder: SnapshotRecorder): number[];
}

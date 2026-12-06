import type { AVLNode, AVLTraceMeta } from '../avl/model';
export interface SetSnapshot extends AVLTraceMeta {
  root: AVLNode | null;
  text: string | null;
  pause: boolean;
}
export class SnapshotRecorder {
  constructor(root?: AVLNode | null, text?: string | null);
  snapshots: SetSnapshot[];
}
export class AVLSet {
  root: AVLNode | null;
  insert(value: number, recorder: SnapshotRecorder): boolean;
  delete(value: number, recorder: SnapshotRecorder): boolean;
  contains(value: number, recorder: SnapshotRecorder): boolean;
  findExtreme(side: 'L' | 'R', recorder: SnapshotRecorder): number | null;
}

import type { AVLHighlightKey, AVLTraceMeta } from '../avl/model';

export class Node {
  constructor(key: number, value: string, left?: Node | null, right?: Node | null, id?: number);
  readonly key: number;
  readonly value: string;
  readonly left: Node | null;
  readonly right: Node | null;
  readonly height: number;
  readonly id: number;
}

interface DictionarySnapshot {
  root: Node | null;
  highlights: Map<number, AVLHighlightKey>;
  pathIds: number[];
  unbalancedPathIds: number[];
  floating: { key: number; val?: string; targetId: number; targetKey?: number; side?: 'L' | 'R'; isNullTarget?: boolean; pillOnly?: boolean } | null;
  activeNull: AVLTraceMeta['activeNull'];
  rotation: AVLTraceMeta['rotation'];
  arrows: AVLTraceMeta['arrows'];
  transfer: { from: number; to: number; label: string } | null;
  text: string | null;
  pause: boolean;
}

export class SnapshotRecorder {
  constructor(root?: Node | null, text?: string | null);
  snapshots: DictionarySnapshot[];
}

export class AVLDictionary {
  root: Node | null;
  insert(key: number, value: string, recorder: SnapshotRecorder): 'inserted' | 'updated';
  delete(key: number, recorder: SnapshotRecorder): boolean;
  valueOf(key: number, recorder: SnapshotRecorder): string | null;
  isDefinedAt(key: number, recorder: SnapshotRecorder): boolean;
  findExtreme(side: 'L' | 'R', recorder: SnapshotRecorder): Node | null;
}

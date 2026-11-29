import type { ThemePalette } from '../../core/types';
import type { SetItem } from './model';

export interface LinkedNode {
  id: number | string; e: number; x: number; y: number;
  next: number | string | null;
}
export interface LinkedSnapshot {
  nodes: LinkedNode[]; firstId: number | string | null; size: number;
  text: string; visualOnly: boolean; pause?: boolean; hideMainStruct?: boolean;
}
export interface LinkedObject {
  id: string; fromId?: string; kind: string; x?: number; y?: number; w?: number; h?: number; r?: number;
  x1?: number; y1?: number; x2?: number; y2?: number; elemY?: number; cell?: number; nodeW?: number;
  alpha?: number; radius?: number; lineWidth?: number;
  text?: string | number; points?: { x: number; y: number }[];
  style?: { fill?: string | false; stroke?: string | null; font?: string; align?: CanvasTextAlign; baseline?: CanvasTextBaseline };
  hit?: { nodeId: number; value: number };
}
export interface LinkedScene {
  objects: LinkedObject[];
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
}
export class SortedLinkedSetRecorder {
  constructor(items: readonly SetItem[], input?: number[], other?: number[]);
  values: number[]; ids: number[]; snapshots: LinkedSnapshot[];
  baseNodes(): LinkedNode[];
  snapshot(text: string, nodes: LinkedNode[], extra?: object): LinkedSnapshot;
  insert(): void; del(): void; contains(): void; iterate(): void; clear(): void;
  setOperation(kind: 'Union' | 'Intersection' | 'Difference'): void;
}
export function renderLinkedSnapshot(snapshot: LinkedSnapshot, palette: ThemePalette): LinkedScene;

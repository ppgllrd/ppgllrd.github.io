import type { ArrayStackCell, ArrayStackGhost, ArrayStackPointer } from '../javaarraystack/model';
import type { ArrayQueueState } from './model';
export const BASE: Readonly<{ arrayLeftX: number; arrayTopY: number; structX: number; structY: number;
  cellPitch: number; reallocOldArrayY: number; reallocNewArrayY: number; transientValueY: number }>;
export interface ArrayQueueSnapshot {
  cells: ArrayStackCell[]; size: number; capacity: number; first: number; last: number;
  storage: (number | null)[]; text: string; visualOnly: boolean; pause?: boolean;
  arrayPointer?: boolean; arrayPointerId?: string; ghosts?: ArrayStackGhost[]; ptrs?: ArrayStackPointer[];
  labels?: Array<{ text: string; x: number; y: number; color?: string; font?: string; align?: CanvasTextAlign; baseline?: CanvasTextBaseline }>;
  cellLabels?: Array<{ text: string; i: number; color?: string; font?: string }>;
  greenReferenceCells?: number[]; flashCells?: number[]; flashValueCells?: number[];
  flashCellIds?: string[]; crossCells?: number[]; flashSize?: boolean; flashElements?: boolean;
  flashFirst?: boolean; flashLast?: boolean;
}
export class ArrayQueueModel {
  constructor(state: ArrayQueueState);
  capacity: number; storage: (number | null)[]; first: number; last: number; size: number;
  snapshots: ArrayQueueSnapshot[];
  snapshot(text: string, extra?: Partial<ArrayQueueSnapshot>): ArrayQueueSnapshot;
  enqueue(value: number): void; dequeue(): void; firstOp(): void; isEmpty(): void; showSize(): void; clear(): void;
}

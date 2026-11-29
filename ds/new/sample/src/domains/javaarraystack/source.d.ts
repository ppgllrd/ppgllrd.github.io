export interface ArrayStackCell {
  id: string; i: number; v: number | null; garbageV?: number; fromId?: string;
  x?: number; y?: number; active?: boolean;
}
export interface ArrayStackGhost { id: string; i: number; v: number; x?: number; y?: number; fromId?: string; }
export interface ArrayStackPointer { id: string; i: number; label: string; x?: number; y?: number; fromId?: string; }
export interface ArrayStackSnapshot {
  cells: ArrayStackCell[]; size: number; capacity: number; values: number[];
  storage: (number | null)[]; text: string; visualOnly: boolean; pause?: boolean;
  arrayPointer?: boolean; arrayPointerId?: string; ghosts?: ArrayStackGhost[]; ptrs?: ArrayStackPointer[];
  labels?: Array<{ text: string; x: number; y: number; color?: string; font?: string; align?: CanvasTextAlign; baseline?: CanvasTextBaseline }>;
  cellLabels?: Array<{ text: string; i: number; color?: string; font?: string }>;
  greenReferenceCells?: number[]; flashCells?: number[]; flashValueCells?: number[];
  flashCellIds?: string[]; crossCells?: number[]; flashSize?: boolean; flashElements?: boolean;
}
export const BASE: Readonly<{ arrayLeftX: number; arrayTopY: number; structX: number; structY: number;
  cellPitch: number; reallocOldArrayY: number; reallocNewArrayY: number; transientValueY: number }>;
export class ArrayStackModel {
  constructor(values?: readonly number[], capacity?: number);
  values: number[]; capacity: number; storage: (number | null)[]; snapshots: ArrayStackSnapshot[];
  snapshot(text: string, values?: readonly number[], capacity?: number, extra?: Partial<ArrayStackSnapshot>): ArrayStackSnapshot;
  push(value: number): void; pop(): void; top(): void; isEmpty(): void; showSize(): void; clear(): void;
}

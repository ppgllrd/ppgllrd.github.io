import type { JavaArrayListState } from './model';
export type Value = number | '?';
export interface Item { id: string; i: number; v: Value; x?: number; y?: number; fromId?: string; active?: boolean; border?: boolean; alpha?: number; }
export interface Pointer { id: string; i: number; label: string; x?: number; y?: number; fromId?: string; }
export interface Iterator { id: string; label: string; index: number; x: number; y: number; fromId?: string; }
export interface RefArrow { id?: string; from: number; objId: string; tipX?: number; tipY?: number; }
export interface JavaArrayListSnapshot {
  cells: Item[]; values: number[]; logicalStorage: Value[]; size: number; capacity: number;
  text: string; visualOnly: boolean; pause?: boolean;
  ghosts?: Item[]; ptrs?: Pointer[]; objBoxes?: Item[]; iterators?: Iterator[]; refArrows?: RefArrow[];
  labels?: Array<{ text: string; x: number; y: number; color?: string; font?: string; align?: CanvasTextAlign }>;
  moves?: Array<{ from: number; to: number }>; arrayPointer?: boolean; arrayPointerId?: string;
  greenList?: boolean; redElements?: boolean; greenElements?: boolean; flashElements?: boolean; flashSize?: boolean;
  hideObjectIds?: string[]; hideObjectIndices?: number[]; redObjectArrows?: number[]; greenObjectArrows?: number[];
  flashRefDots?: number[]; flashObjects?: number[]; flashCells?: number[]; flashCellIds?: string[];
  crossObjectIds?: string[]; crossObjects?: number[]; crossCells?: number[];
}
export const BASE: Readonly<{ arrayLeftX: number; arrayTopY: number; structLeftX: number; structTopY: number;
  transientValueY: number; cellPitch: number; reallocOldArrayY: number; reallocNewArrayY: number }>;
export class JavaArrayListModel {
  constructor(state: JavaArrayListState);
  values: number[]; capacity: number; storage: Value[]; snapshots: JavaArrayListSnapshot[];
  snapshot(text: string, values?: readonly number[], capacity?: number, extra?: Partial<JavaArrayListSnapshot>): JavaArrayListSnapshot;
  append(value: number): void; insert(index: number, value: number): void; get(index: number): void;
  set(index: number, value: number): void; del(index: number): void; clear(): void; iterate(): void;
}

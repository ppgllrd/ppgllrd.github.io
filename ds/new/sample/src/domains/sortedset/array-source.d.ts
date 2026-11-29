import type { JavaArrayListSnapshot, Value } from '../javaarraylist/model';
export interface ArrayCustomObject {
  id: string; kind: string; x?: number; y?: number; w?: number; h?: number; r?: number;
  x1?: number; y1?: number; x2?: number; y2?: number; lineWidth?: number;
  text?: string | number; font?: string; fill?: string; stroke?: string; color?: string; align?: CanvasTextAlign;
}
export interface ArraySnapshot extends Partial<JavaArrayListSnapshot> {
  text: string; visualOnly: boolean; pause?: boolean;
  customObjects?: ArrayCustomObject[];
  finder?: { x: number; y: number; found: boolean | null; index: number | null };
  searchBoxes?: { label: string; i: number; x: number; y: number; fill: string; color: string; hasArrow: boolean }[];
  searchCompare?: { i: number; text: string; kind: 'match' | 'check' | 'left' | 'right' };
  greenReferenceCells?: number[]; redReferenceCells?: number[];
  greenSet?: boolean; redArrayPointer?: boolean;
  range?: [number, number]; flashFinder?: string;
}
export class SortedArraySetRecorder {
  constructor(values: readonly number[], capacity: number, input?: number[], other?: number[]);
  values: number[]; capacity: number; storage: Value[]; snapshots: ArraySnapshot[];
  snapshot(text: string, values?: readonly number[], capacity?: number, extra?: object): ArraySnapshot;
  insert(): void; del(): void; contains(): void; iterate(): void; clear(): void;
  setOp(kind: 'Union' | 'Intersection' | 'Difference'): void;
}

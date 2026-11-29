export type TableKind = 'linearprobing' | 'separatechaining';
export interface ChainItem { key: string; id: number; }
export interface TableState { kind: TableKind; table: (string | null)[] | ChainItem[][]; size: number; capacity: number; maxLoadFactor: number; maxDepth?: number; }
export interface TableMeta {
  text?: string; pause?: boolean; hashCalc?: { key: string; hash: number };
  highlightIdx?: number; holeIdx?: number; targetIndex?: number; missIndex?: number;
  hit?: boolean; miss?: boolean; update?: boolean; probeCheck?: boolean;
  probeArrows?: { from: number; to: number }[]; shiftArrow?: { from: number; to: number };
  startProbeIdx?: number; highlightNode?: { col: number; depth: number; type: 'HIT' | 'EXAMINE' | 'MISS_PTR' | 'UPDATE' };
  rehashMode?: boolean; oldTable?: (string | null)[] | ChainItem[][]; oldCapacity?: number;
  processedIndices?: number[]; processedIds?: number[]; flyingNode?: { key: string; id?: number; fromIdx: number; fromDepth?: number; toIdx: number };
  flyingMove?: { key: string; fromIdx: number; toIdx: number }; animation?: string; animationCol?: number; animationDepth?: number;
}
export interface LinearData { table: (string | null)[]; size: number; capacity: number; maxLoadFactor: number; }
export interface ChainData { table: ChainItem[][]; size: number; capacity: number; maxLoadFactor: number; maxDepth: number; }

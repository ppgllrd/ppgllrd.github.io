import type { LinearData, TableMeta } from './types';
export class LinearProbingHashTable {
  constructor(capacity?: number, maxLoadFactor?: number);
  table: (string | null)[]; size: number; capacity: number; maxLoadFactor: number;
  getSnapshotData(): LinearData; getMaxCluster(): number; hash(key: string): number; hashDetails(key: string, capacity?: number): { idx: number; desc: string };
  insert(key: string, record: (data: LinearData, meta: TableMeta) => void, history?: boolean): boolean;
  search(key: string, record: (data: LinearData, meta: TableMeta) => void): boolean;
  delete(key: string, record: (data: LinearData, meta: TableMeta) => void, mode?: 'rehashCluster' | 'backward', history?: boolean): boolean;
  rehash(record: (data: LinearData, meta: TableMeta) => void): void;
  cleanUp(record: (data: LinearData, meta: TableMeta) => void, text?: string): void;
}

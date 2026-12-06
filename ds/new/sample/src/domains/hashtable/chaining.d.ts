import type { ChainData, TableMeta } from './types';
export class Node {
  constructor(key: string, next?: Node | null);
  key: string; id: number; next: Node | null;
}
export class SeparateChainingHashTable {
  constructor(capacity?: number, maxLoadFactor?: number);
  table: (Node | null)[]; size: number; capacity: number; maxLoadFactor: number;
  getSnapshotData(): ChainData; hash(key: string): number; hashDetails(key: string, capacity?: number): { idx: number; desc: string };
  insert(key: string, record: (data: ChainData, meta: TableMeta) => void, history?: boolean): boolean;
  search(key: string, record: (data: ChainData, meta: TableMeta) => void): boolean;
  delete(key: string, record: (data: ChainData, meta: TableMeta) => void, history?: boolean): boolean;
  rehash(record: (data: ChainData, meta: TableMeta) => void): void;
  cleanUp(record: (data: ChainData, meta: TableMeta) => void, text?: string): void;
}

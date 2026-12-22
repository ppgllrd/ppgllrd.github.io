import type { TraceSnapshot } from '../../core/types';
import { LinearProbingHashTable } from './linear';
import { Node, SeparateChainingHashTable } from './chaining';
import type { ChainItem, LinearData, ChainData, TableKind, TableMeta, TableState } from './types';
export type { ChainItem, TableKind, TableMeta, TableState } from './types';

export type TableSnapshot = TraceSnapshot<TableState, TableMeta>;
export type DeleteMode = 'rehashCluster' | 'backward';
export function emptyTable(kind: TableKind, capacity = kind === 'linearprobing' ? 11 : 5,
  maxLoadFactor = kind === 'linearprobing' ? 0.5 : 2): TableState {
  return kind === 'linearprobing'
    ? { kind, capacity, maxLoadFactor, size: 0, table: Array<null>(capacity).fill(null) }
    : { kind, capacity, maxLoadFactor, size: 0, table: Array.from({ length: capacity }, () => []), maxDepth: 0 };
}
export function snapshotTable(state: TableState, meta: TableMeta = {}): TableSnapshot {
  return { state, meta, text: meta.text ?? 'Ready.', pause: Boolean(meta.pause), visualOnly: false, keepStatus: false };
}
export function tableModel(state: TableState) {
  const linear = state.kind === 'linearprobing' ? new LinearProbingHashTable(state.capacity, state.maxLoadFactor) : null;
  const chain = state.kind === 'separatechaining' ? new SeparateChainingHashTable(state.capacity, state.maxLoadFactor) : null;
  if (linear) { linear.table = [...state.table as (string | null)[]]; linear.size = state.size; }
  if (chain) {
    chain.table = (state.table as ChainItem[][]).map(items => {
      let head: Node | null = null;
      for (let i = items.length - 1; i >= 0; i--) {
        const node = new Node(items[i].key, head); node.id = items[i].id; head = node;
      }
      return head;
    });
    chain.size = state.size;
  }
  const snapshots = [snapshotTable(state)];
  const recordLinear = (data: LinearData, meta: TableMeta) => snapshots.push(snapshotTable({ ...data, kind: 'linearprobing' }, meta));
  const recordChain = (data: ChainData, meta: TableMeta) => snapshots.push(snapshotTable({ ...data, kind: 'separatechaining' }, meta));
  return {
    snapshots,
    insert(key: string) { if (linear) linear.insert(key, recordLinear, false); else chain!.insert(key, recordChain, false); },
    search(key: string) { return linear ? linear.search(key, recordLinear) : chain!.search(key, recordChain); },
    delete(key: string, mode: DeleteMode) { return linear ? linear.delete(key, recordLinear, mode, false) : chain!.delete(key, recordChain, false); },
    reconfigureLoad(load: number) {
      if (linear) {
        linear.maxLoadFactor = load;
        if (linear.size / linear.capacity > load) linear.rehash(recordLinear);
        linear.cleanUp(recordLinear, `Max load factor set to ${load}.`);
      } else {
        chain!.maxLoadFactor = load;
        if (chain!.size / chain!.capacity > load) chain!.rehash(recordChain);
        chain!.cleanUp(recordChain, `Max load factor set to ${load}.`);
      }
    },
    result(): TableState {
      return linear ? { ...linear.getSnapshotData(), kind: 'linearprobing' }
        : { ...chain!.getSnapshotData(), kind: 'separatechaining' };
    }
  };
}

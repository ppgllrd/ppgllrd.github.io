import type { LayoutEngine } from '../../core/types';
import type { ChainItem, TableMeta, TableState } from './model';

export type TableViewOptions = Record<string, never>;
export interface TableResolved { state: TableState; meta: TableMeta; }
export const TableLayout: LayoutEngine<TableState, TableMeta, TableViewOptions, TableResolved> = {
  resolve(snapshot) { return { state: snapshot.state, meta: snapshot.meta }; },
  getBounds({ state, meta }) {
    const linear = state.kind === 'linearprobing', unit = linear ? 46 : 44;
    const width = meta.rehashMode && meta.oldCapacity ? linear
      ? Math.max(meta.oldCapacity, state.capacity) * unit + 180
      : (meta.oldCapacity + state.capacity) * unit + 240
      : state.capacity * unit + 240;
    const depth = linear ? 0 : Math.max(0, ...(state.table as ChainItem[][]).map(list => list.length),
      ...((meta.oldTable as ChainItem[][] | undefined) ?? []).map(list => list.length));
    return { minX: -width / 2 - 60, maxX: width / 2 + 60,
      minY: meta.rehashMode ? -270 : -250, maxY: linear ? 220 : Math.max(150, depth * 62 + 100), hasNodes: true };
  }
};

import type { LayoutEngine, SceneBounds } from '../../core/types';
import { ARRAYLIST_VISUAL as V, type ArrayCell, type ArrayListState, type ArrayTraceMeta } from './model';

export type ArrayListViewOptions = Record<string, never>;
export type PositionedCell = ArrayCell & { x: number; y: number };
export type ArrayListResolved = Omit<ArrayTraceMeta, 'cells' | 'ptrs'> & {
  cells: PositionedCell[];
  ptrs: Array<{ id: string; label: string; i: number; x: number; y: number; alpha?: number }>;
};

export const ArrayListLayout: LayoutEngine<ArrayListState, ArrayTraceMeta, ArrayListViewOptions, ArrayListResolved> = {
  resolve(snapshot) {
    const meta = snapshot.meta;
    return {
      ...meta,
      cells: meta.cells.map(cell => ({ ...cell, x: cell.x ?? V.arrayLeftX + cell.i * V.cellPitch, y: cell.y ?? V.arrayTopY })),
      ptrs: (meta.ptrs ?? []).map((p, index) => ({
        ...p, x: p.x ?? V.arrayLeftX + p.i * V.cellPitch, y: p.y ?? V.arrayTopY - 95 - index * (V.cell + 6)
      }))
    };
  },
  getBounds(meta): SceneBounds {
    const bounds: SceneBounds = { minX: V.bounds.defaultMinX, minY: V.bounds.defaultMinY, maxX: V.bounds.defaultMaxX, maxY: V.bounds.defaultMaxY };
    for (const cell of [...meta.cells, ...(meta.ghosts ?? [])]) {
      bounds.minX = Math.min(bounds.minX, cell.x - V.bounds.leftExtra);
      bounds.maxX = Math.max(bounds.maxX, cell.x + V.bounds.rightExtra);
      bounds.minY = Math.min(bounds.minY, cell.y - V.bounds.topExtra);
      bounds.maxY = Math.max(bounds.maxY, cell.y + V.bounds.bottomExtra);
    }
    return bounds;
  }
};

import type { LayoutEngine, SceneBounds } from '../../core/types';
import { BASE, type ArrayQueueSnapshot, type ArrayQueueState } from './model';
import type { ArrayStackCell, ArrayStackGhost, ArrayStackPointer } from '../javaarraystack/model';
type Positioned<T> = T & { x: number; y: number };
export type ArrayQueueViewOptions = Record<string, never>;
export interface ArrayQueueResolved extends Omit<ArrayQueueSnapshot, 'cells' | 'ghosts' | 'ptrs'> {
  cells: Positioned<ArrayStackCell>[]; ghosts: Positioned<ArrayStackGhost>[]; ptrs: Positioned<ArrayStackPointer>[];
}
export const ArrayQueueLayout: LayoutEngine<ArrayQueueState, ArrayQueueSnapshot, ArrayQueueViewOptions, ArrayQueueResolved> = {
  resolve(snapshot) {
    const meta = snapshot.meta;
    return { ...meta,
      cells: meta.cells.map((c, i) => ({ ...c, x: c.x ?? BASE.arrayLeftX + i * BASE.cellPitch, y: c.y ?? BASE.arrayTopY })),
      ghosts: (meta.ghosts || []).map(g => ({ ...g, x: g.x ?? BASE.arrayLeftX + g.i * BASE.cellPitch, y: g.y ?? BASE.transientValueY })),
      ptrs: (meta.ptrs || []).map((p, i) => ({ ...p, x: BASE.arrayLeftX + p.i * BASE.cellPitch, y: p.y ?? BASE.arrayTopY - 78 - i * 62 }))
    };
  },
  getBounds(s): SceneBounds {
    const bounds = { minX: 20, minY: 20, maxX: 780, maxY: 560 };
    for (const c of [...s.cells, ...s.ghosts, ...s.ptrs]) {
      bounds.minX = Math.min(bounds.minX, c.x - 235); bounds.maxX = Math.max(bounds.maxX, c.x + 105);
      bounds.minY = Math.min(bounds.minY, c.y - 130); bounds.maxY = Math.max(bounds.maxY, c.y + 230);
    }
    return bounds;
  }
};

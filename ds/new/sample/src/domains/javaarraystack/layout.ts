import type { LayoutEngine, SceneBounds } from '../../core/types';
import { BASE, type ArrayStackCell, type ArrayStackGhost, type ArrayStackPointer, type ArrayStackSnapshot, type ArrayStackState } from './model';

export type ArrayStackViewOptions = Record<string, never>;
type Positioned<T> = T & { x: number; y: number };
export interface ArrayStackResolved extends Omit<ArrayStackSnapshot, 'cells' | 'ghosts' | 'ptrs'> {
  cells: Positioned<ArrayStackCell>[]; ghosts: Positioned<ArrayStackGhost>[]; ptrs: Positioned<ArrayStackPointer>[];
}
export const ArrayStackLayout: LayoutEngine<ArrayStackState, ArrayStackSnapshot, ArrayStackViewOptions, ArrayStackResolved> = {
  resolve(snapshot) {
    const meta = snapshot.meta;
    return { ...meta,
      cells: meta.cells.map((c, i) => ({ ...c, x: c.x ?? BASE.arrayLeftX + i * BASE.cellPitch, y: c.y ?? BASE.arrayTopY })),
      ghosts: (meta.ghosts || []).map(g => ({ ...g, x: g.x ?? BASE.arrayLeftX + g.i * BASE.cellPitch, y: g.y ?? BASE.transientValueY })),
      ptrs: (meta.ptrs || []).map((p, i) => ({ ...p, x: p.x ?? BASE.arrayLeftX + p.i * BASE.cellPitch, y: p.y ?? BASE.arrayTopY - 78 - i * 62 }))
    };
  },
  getBounds(s): SceneBounds {
    const bounds = { minX: 20, minY: 20, maxX: 760, maxY: 540 };
    for (const c of [...s.cells, ...s.ghosts, ...s.ptrs]) {
      bounds.minX = Math.min(bounds.minX, c.x - 220); bounds.maxX = Math.max(bounds.maxX, c.x + 90);
      bounds.minY = Math.min(bounds.minY, c.y - 130); bounds.maxY = Math.max(bounds.maxY, c.y + 190);
    }
    return bounds;
  }
};

import type { LayoutEngine, SceneBounds } from '../../core/types';
import { BASE, type JavaArrayListSnapshot, type JavaArrayListState, type Item, type Pointer, type Iterator } from './model';
type Positioned<T> = T & { x: number; y: number };
export type JavaArrayListViewOptions = Record<string, never>;
export interface JavaArrayListResolved extends Omit<JavaArrayListSnapshot, 'cells' | 'ghosts' | 'ptrs' | 'objBoxes' | 'iterators'> {
  cells: Positioned<Item>[]; ghosts: Positioned<Item>[]; ptrs: Positioned<Pointer>[];
  objBoxes: Positioned<Item>[]; iterators: Iterator[];
}
export const JavaArrayListLayout: LayoutEngine<JavaArrayListState, JavaArrayListSnapshot, JavaArrayListViewOptions, JavaArrayListResolved> = {
  resolve(snapshot) {
    const meta = snapshot.meta;
    return { ...meta,
      cells: meta.cells.map((c, i) => ({ ...c, x: c.x ?? BASE.arrayLeftX + i * BASE.cellPitch, y: c.y ?? BASE.arrayTopY })),
      ghosts: (meta.ghosts || []).map(g => ({ ...g, x: g.x ?? BASE.arrayLeftX + g.i * BASE.cellPitch, y: g.y ?? BASE.transientValueY })),
      ptrs: (meta.ptrs || []).map((p, i) => ({ ...p, x: p.x ?? BASE.arrayLeftX + p.i * BASE.cellPitch, y: p.y ?? BASE.arrayTopY - 95 - i * 64 })),
      objBoxes: (meta.objBoxes || []).map(o => ({ ...o, x: o.x ?? BASE.arrayLeftX + o.i * BASE.cellPitch, y: o.y ?? BASE.arrayTopY })),
      iterators: meta.iterators || []
    };
  },
  getBounds(s): SceneBounds {
    const bounds = { minX: 20, minY: 35, maxX: 760, maxY: 470 };
    for (const c of [...s.cells, ...s.ghosts, ...s.ptrs, ...s.objBoxes, ...s.iterators]) {
      bounds.minX = Math.min(bounds.minX, c.x - 210); bounds.maxX = Math.max(bounds.maxX, c.x + 110);
      bounds.minY = Math.min(bounds.minY, c.y - 125); bounds.maxY = Math.max(bounds.maxY, c.y + 175);
    }
    return bounds;
  }
};

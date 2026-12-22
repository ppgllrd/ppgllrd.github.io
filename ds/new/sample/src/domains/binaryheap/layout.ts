import type { LayoutEngine, SceneBounds } from '../../core/types';
import type { HeapRawSnapshot, HeapState } from './model';

export interface BinaryHeapViewOptions { showIndices: boolean; showNulls: boolean }
export interface HeapPosition { id: number; value: number; index: number; x: number; y: number; depth: number; arrayX: number; arrayY: number }
export interface HeapResolved { nodes: HeapPosition[]; bounds: SceneBounds; arrayY: number }
export const BINARY_HEAP_VISUAL = Object.freeze({ radius: 28, levelHeight: 82, arrayCell: 46, topY: 50, arrayGap: 115 });

export const BinaryHeapLayout: LayoutEngine<HeapState, HeapRawSnapshot, BinaryHeapViewOptions, HeapResolved> = {
  getCacheKey: snapshot => snapshot.state,
  resolve(snapshot) {
    const items = snapshot.state;
    if (!items.length) return { nodes: [], arrayY: 220, bounds: { minX: 0, maxX: 0, minY: 0, maxY: 0, hasNodes: false } };
    const maxDepth = Math.floor(Math.log2(items.length));
    const arrayY = BINARY_HEAP_VISUAL.topY + maxDepth * BINARY_HEAP_VISUAL.levelHeight + BINARY_HEAP_VISUAL.arrayGap;
    const nodes: HeapPosition[] = [];
    const traverse = (index: number, x: number, y: number, span: number, depth: number) => {
      if (index >= items.length) return;
      const item = items[index];
      nodes.push({ id: item.id, value: item.val, index, x, y, depth,
        arrayX: -items.length * BINARY_HEAP_VISUAL.arrayCell / 2 + index * BINARY_HEAP_VISUAL.arrayCell, arrayY });
      traverse(index * 2 + 1, x - span / 2, y + BINARY_HEAP_VISUAL.levelHeight, span / 2, depth + 1);
      traverse(index * 2 + 2, x + span / 2, y + BINARY_HEAP_VISUAL.levelHeight, span / 2, depth + 1);
    };
    traverse(0, 0, BINARY_HEAP_VISUAL.topY, 2 ** maxDepth * 58, 0);
    const r = BINARY_HEAP_VISUAL.radius, half = items.length * BINARY_HEAP_VISUAL.arrayCell / 2;
    return { nodes, arrayY, bounds: {
      minX: Math.min(-half, ...nodes.map(n => n.x - r)),
      maxX: Math.max(half, ...nodes.map(n => n.x + r)),
      minY: Math.min(...nodes.map(n => n.y - r)),
      maxY: Math.max(arrayY + BINARY_HEAP_VISUAL.arrayCell + 24, ...nodes.map(n => n.y + r)),
      hasNodes: true
    } };
  },
  getBounds: resolved => resolved.bounds
};

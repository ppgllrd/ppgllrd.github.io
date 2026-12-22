import type { LayoutEngine, SceneBounds } from '../../core/types';
import type { HeapNode, HeapSnapshot, NodeId } from './model';

export interface MergeHeapViewOptions { structView: boolean; showNulls: boolean; }
export interface HeapPosition { node: HeapNode; x: number; y: number; depth: number; parent: NodeId | null; side: 'L' | 'R' | null; rootIndex: number; }
export interface MergeHeapResolved { positions: Map<NodeId, HeapPosition>; meta: HeapSnapshot; }
export const MergeHeapLayout: LayoutEngine<HeapNode | null, HeapSnapshot, MergeHeapViewOptions, MergeHeapResolved> = {
  resolve(snapshot, opts) {
    const positions = new Map<NodeId, HeapPosition>();
    let counter = 0;
    const walk = (node: HeapNode | null, depth: number, rootIndex: number, parent: NodeId | null, side: 'L' | 'R' | null) => {
      if (!node) return;
      walk(node.left, depth + 1, rootIndex, node.id, 'L');
      positions.set(node.id, { node, x: counter++ * (opts.structView ? 162 : 74.2),
        y: (opts.structView ? 112 : 65) + depth * (opts.structView ? 104 : 76), depth, parent, side, rootIndex });
      walk(node.right, depth + 1, rootIndex, node.id, 'R');
    };
    snapshot.meta.roots.forEach((root, index) => {
      walk(root, snapshot.meta.rootDepths[index] ?? 0, index, null, null);
      counter++;
    });
    return { positions, meta: snapshot.meta };
  },
  getBounds(resolved, opts): SceneBounds {
    const allItems = [...resolved.positions.values()];
    const focus = resolved.meta.shouldFit ? resolved.meta.focusIndices : null;
    const focused = focus ? allItems.filter(position => focus.includes(position.rootIndex)) : allItems;
    const items = focused.length ? focused : allItems;
    if (!items.length) return { minX: -100, maxX: 100, minY: 0, maxY: 180, hasNodes: false };
    return { minX: Math.min(...items.map(p => p.x - (opts.structView ? 160 : 46))),
      maxX: Math.max(...items.map(p => p.x + (opts.structView ? 60 : 46))),
      minY: Math.min(...items.map(p => p.y - (opts.structView ? 110 : 52))),
      maxY: Math.max(...items.map(p => p.y + (opts.structView ? 70 : 72))), hasNodes: true };
  }
};

import type { LayoutEngine } from '../../core/types';
import type { DijkstraState } from './model';

export interface DijkstraViewOptions { hoveredPath?: string | null }
export type DijkstraResolved = DijkstraState;
export const DijkstraLayout: LayoutEngine<DijkstraState, Record<string, never>, DijkstraViewOptions, DijkstraResolved> = {
  resolve(snapshot) { return snapshot.state; },
  getBounds(state) {
    const points = Object.values(state.graph.nodes);
    if (!points.length) return { minX: 0, minY: 0, maxX: 600, maxY: 350, hasNodes: false };
    return { minX: Math.min(...points.map(p => p.x)) - 72, maxX: Math.max(...points.map(p => p.x)) + 72,
      minY: Math.min(...points.map(p => p.y)) - 78, maxY: Math.max(...points.map(p => p.y)) + 78, hasNodes: true };
  }
};

import type { LayoutEngine, SceneBounds } from '../../core/types';
import type { Graph, TraversalState, TraversalStep } from './model';

export type TraversalViewOptions = Record<string, never>;
export interface TraversalResolved { step: TraversalStep; graph: Graph; positions: Map<number, { x: number; y: number }>;
  treePositions: Map<number, { x: number; y: number }>; }
export const TraversalLayout: LayoutEngine<TraversalState, TraversalStep, TraversalViewOptions, TraversalResolved> = {
  resolve(snapshot) {
    const graph = snapshot.state.graph, step = snapshot.meta, positions = new Map<number, { x: number; y: number }>();
    const hasPositions = graph.nodes.every(n => n.x !== undefined && n.y !== undefined);
    if (hasPositions) {
      const xs = graph.nodes.map(n => n.x!), ys = graph.nodes.map(n => n.y!);
      const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
      const scale = Math.min(1, 540 / Math.max(1, maxX - minX), 440 / Math.max(1, maxY - minY));
      for (const n of graph.nodes) positions.set(n.id, { x: 420 + (n.x! - (minX + maxX) / 2) * scale, y: 300 + (n.y! - (minY + maxY) / 2) * scale });
    } else graph.nodes.forEach((n, i) => {
      const angle = -Math.PI / 2 + i * Math.PI * 2 / graph.nodes.length;
      const radius = Math.max(160, graph.nodes.length * 17);
      positions.set(n.id, { x: 420 + radius * Math.cos(angle), y: 300 + radius * Math.sin(angle) });
    });
    const treePositions = new Map<number, { x: number; y: number }>();
    const children = new Map<number, number[]>();
    for (const e of step.treeEdgeUpdates) children.set(e.from, [...(children.get(e.from) || []), e.to]);
    let leaf = 0;
    const root = step.treeNodeUpdates.find(n => !step.treeEdgeUpdates.some(e => e.to === n.id));
    const walk = (id: number, level: number): number => {
      const kids = children.get(id) || [];
      const x = kids.length ? kids.map(child => walk(child, level + 1)).reduce((a, b) => a + b, 0) / kids.length : leaf++ * 76;
      treePositions.set(id, { x, y: 95 + level * 92 });
      return x;
    };
    if (root) walk(root.id, 0);
    for (const p of treePositions.values()) p.x += 1050;
    return { step, graph, positions, treePositions };
  },
  getBounds(s): SceneBounds {
    const points = [...s.positions.values(), ...s.treePositions.values()];
    return { minX: 20, minY: Math.min(20, ...points.map(p => p.y - 80)),
      maxX: Math.max(1450, ...points.map(p => p.x + 100)), maxY: Math.max(600, ...points.map(p => p.y + 100)) };
  }
};

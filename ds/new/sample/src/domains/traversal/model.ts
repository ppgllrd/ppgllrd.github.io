import type { TraceSnapshot } from '../../core/types';
import { traversal, type Graph, type TraversalStep } from './source';
export { makeGraph, traversal } from './source';
export type { Graph, GraphNode, GraphEdge, TraversalStep } from './source';
export interface TraversalState { graph: Graph; start: number; depthFirst: boolean; step: TraversalStep; }
export function traversalSnapshots(graph: Graph, start: number, depthFirst: boolean): TraceSnapshot<TraversalState, TraversalStep>[] {
  return traversal(graph, start, depthFirst).map(step => ({
    state: { graph, start, depthFirst, step }, meta: step, text: step.action, pause: true, visualOnly: false, keepStatus: false
  }));
}

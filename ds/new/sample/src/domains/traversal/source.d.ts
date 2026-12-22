export interface GraphNode { id: number; label: string; x?: number; y?: number; }
export interface GraphEdge { id?: string; from: number; to: number; }
export interface Graph { nodes: GraphNode[]; edges: GraphEdge[]; }
export interface TraversalStep {
  line: number; pending: Array<{ dest: number; src: number | null; treeLevel: number }>;
  visited: Set<number>; parentMap: Map<number, number | null>; visitedSequence: number[];
  currentV: number | null; currentW: number | null; currentU: number | null; action: string;
  graphNodeUpdates: Array<{ id: number; label: string; color: { background: string; border: string }; borderWidth?: number }>;
  graphEdgeUpdates: Array<{ id: string; from: number; to: number; color: string | { color: string }; width: number }>;
  treeNodeUpdates: Array<{ id: number; label: string; level: number; title: string }>;
  treeEdgeUpdates: Array<{ id: string; from: number; to: number }>;
}
export function makeGraph(name: string): Graph;
export function traversal(graph: Graph, start: number, depthFirst: boolean): TraversalStep[];

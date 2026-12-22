import type { TraceSnapshot } from '../../core/types';

export interface Point { x: number; y: number; }
export interface Edge { u: string; v: string; w: number; }
export interface Graph { nodes: Record<string, Point>; edges: Edge[]; directed: boolean; }
export interface Extension { src: string; dst: string; cost: number; }
export interface Cost { cost: number; parent: string | null; }
export interface DijkstraState {
  graph: Graph; optimal: Record<string, Cost>; queue: Extension[]; activeNode: string | null;
  activeEdge: Edge | null; selected: Extension | null; sortingIndex: number | null; action: string;
}
export type DijkstraSnapshot = TraceSnapshot<DijkstraState, Record<string, never>>;
const sampleEdges: Edge[] = [
  { u: 'a', v: 'b', w: 3 }, { u: 'a', v: 'd', w: 7 }, { u: 'b', v: 'c', w: 4 },
  { u: 'b', v: 'd', w: 2 }, { u: 'd', v: 'c', w: 5 }, { u: 'd', v: 'e', w: 4 }, { u: 'c', v: 'e', w: 6 }
];
export const GRAPH_PRESETS: Record<string, Graph> = {
  sample: { directed: false, nodes: { a: { x: 150, y: 80 }, b: { x: 400, y: 80 }, c: { x: 650, y: 80 },
    d: { x: 400, y: 310 }, e: { x: 650, y: 310 } }, edges: sampleEdges },
  dense: { directed: false, nodes: { '1': { x: 250, y: 65 }, '2': { x: 500, y: 65 }, '3': { x: 700, y: 195 },
    '4': { x: 500, y: 325 }, '5': { x: 250, y: 325 }, '6': { x: 65, y: 195 }, center: { x: 375, y: 195 } },
    edges: [{ u: '1', v: '2', w: 2 }, { u: '2', v: '3', w: 3 }, { u: '3', v: '4', w: 1 },
      { u: '4', v: '5', w: 2 }, { u: '5', v: '6', w: 3 }, { u: '6', v: '1', w: 1 },
      { u: 'center', v: '1', w: 4 }, { u: 'center', v: '2', w: 3 }, { u: 'center', v: '3', w: 5 },
      { u: 'center', v: '4', w: 2 }, { u: 'center', v: '5', w: 4 }, { u: 'center', v: '6', w: 3 }] },
  sparse: { directed: false, nodes: { s: { x: 60, y: 195 }, a: { x: 190, y: 100 }, b: { x: 190, y: 290 },
    c: { x: 360, y: 100 }, d: { x: 360, y: 290 }, e: { x: 520, y: 195 }, t: { x: 670, y: 195 } },
    edges: [{ u: 's', v: 'a', w: 2 }, { u: 's', v: 'b', w: 4 }, { u: 'a', v: 'c', w: 3 },
      { u: 'b', v: 'd', w: 1 }, { u: 'c', v: 'e', w: 2 }, { u: 'd', v: 'e', w: 5 },
      { u: 'e', v: 't', w: 1 }, { u: 'b', v: 'a', w: 1 }] },
  diamond: { directed: false, nodes: { start: { x: 70, y: 195 }, u1: { x: 240, y: 70 }, d1: { x: 240, y: 320 },
    mid: { x: 375, y: 195 }, u2: { x: 510, y: 70 }, d2: { x: 510, y: 320 }, end: { x: 680, y: 195 } },
    edges: [{ u: 'start', v: 'u1', w: 5 }, { u: 'start', v: 'd1', w: 5 }, { u: 'u1', v: 'mid', w: 5 },
      { u: 'd1', v: 'mid', w: 5 }, { u: 'mid', v: 'u2', w: 5 }, { u: 'mid', v: 'd2', w: 5 },
      { u: 'u2', v: 'end', w: 5 }, { u: 'd2', v: 'end', w: 5 }] },
  disconnected: { directed: false, nodes: { a: { x: 100, y: 110 }, b: { x: 280, y: 75 }, c: { x: 280, y: 295 },
    d: { x: 100, y: 265 }, x: { x: 510, y: 110 }, y: { x: 670, y: 195 }, z: { x: 510, y: 285 } },
    edges: [{ u: 'a', v: 'b', w: 4 }, { u: 'a', v: 'd', w: 2 }, { u: 'd', v: 'c', w: 3 },
      { u: 'b', v: 'c', w: 5 }, { u: 'b', v: 'd', w: 1 }, { u: 'x', v: 'y', w: 3 },
      { u: 'y', v: 'z', w: 2 }, { u: 'x', v: 'z', w: 6 }] }
};
export function copyGraph(graph: Graph): Graph {
  return { nodes: Object.fromEntries(Object.entries(graph.nodes).map(([id, point]) => [id, { ...point }])),
    edges: graph.edges.map(e => ({ ...e })), directed: graph.directed };
}
export function randomGraph(directed: boolean, random: () => number = Math.random): Graph {
  const count = 6 + Math.floor(random() * 3), labels = 'abcdefgh'.slice(0, count).split('');
  const nodes = Object.fromEntries(labels.map((label, i) => {
    const angle = i / count * Math.PI * 2 - Math.PI / 2;
    return [label, { x: Math.round(380 + Math.cos(angle) * 260 + (random() - 0.5) * 45),
      y: Math.round(200 + Math.sin(angle) * 135 + (random() - 0.5) * 35) }];
  }));
  const edges: Edge[] = labels.map((u, i) => ({ u, v: labels[(i + 1) % count], w: 1 + Math.floor(random() * 9) }));
  for (let i = 0; i < count; i++) for (let j = i + 1; j < count; j++) {
    const u = labels[i], v = labels[j];
    if (random() < 0.18 && !edges.some(e => e.u === u && e.v === v || !directed && e.u === v && e.v === u))
      edges.push({ u, v, w: 1 + Math.floor(random() * 9) });
  }
  return { nodes, edges, directed };
}
export function initialDijkstra(graph: Graph): DijkstraState {
  return { graph: copyGraph(graph), optimal: {}, queue: [], activeNode: null, activeEdge: null, selected: null, sortingIndex: null, action: 'READY' };
}
export function dijkstraSnapshot(state: DijkstraState, text: string, pause = true): DijkstraSnapshot {
  return { state: { ...state, optimal: { ...state.optimal }, queue: state.queue.map(e => ({ ...e })),
    activeEdge: state.activeEdge ? { ...state.activeEdge } : null, selected: state.selected ? { ...state.selected } : null },
    meta: {}, text, pause, visualOnly: false, keepStatus: false };
}
export function pathTo(state: DijkstraState, vertex: string): string[] {
  const path = [vertex], seen = new Set(path);
  let parent = state.optimal[vertex]?.parent;
  while (parent && !seen.has(parent)) { path.unshift(parent); seen.add(parent); parent = state.optimal[parent]?.parent; }
  return path;
}
export function dijkstra(graph: Graph, source: string, optimized: boolean): DijkstraSnapshot[] {
  if (!Object.hasOwn(graph.nodes, source)) throw new RangeError('Source vertex does not exist.');
  if (graph.edges.some(e => !Object.hasOwn(graph.nodes, e.u) || !Object.hasOwn(graph.nodes, e.v) || !Number.isInteger(e.w) || e.w < 1))
    throw new RangeError('Edges must have valid vertices and positive integer weights.');
  const state = initialDijkstra(graph), steps: DijkstraSnapshot[] = [];
  const emit = (text: string) => steps.push(dijkstraSnapshot(state, text));
  const add = (ext: Extension, edge: Edge) => {
    state.activeNode = ext.src; state.activeEdge = edge; state.action = 'ADD'; state.queue.push(ext);
    state.sortingIndex = state.queue.length - 1;
    emit(`Adding extension ${ext.src} → ${ext.dst} (cost ${ext.cost}).`);
    while (state.sortingIndex > 0 && state.queue[state.sortingIndex].cost < state.queue[state.sortingIndex - 1].cost) {
      const i = state.sortingIndex;
      [state.queue[i - 1], state.queue[i]] = [state.queue[i], state.queue[i - 1]];
      state.sortingIndex--;
      emit(`Sorting extension ${ext.src} → ${ext.dst}.`);
    }
    state.sortingIndex = null; state.activeEdge = null;
  };
  state.optimal[source] = { cost: 0, parent: null }; state.activeNode = source; state.action = 'OPTIMIZED';
  emit(`Optimized ${source} with cost 0.`);
  const outgoing = (v: string) => graph.edges.filter(e => e.u === v || !graph.directed && e.v === v);
  if (optimized) {
    const extend = (v: string) => {
      for (const edge of outgoing(v)) {
        const target = edge.u === v ? edge.v : edge.u;
        if (!Object.hasOwn(state.optimal, target)) add({ src: v, dst: target, cost: state.optimal[v].cost + edge.w }, edge);
      }
    };
    extend(source);
    while (Object.keys(state.optimal).length < Object.keys(graph.nodes).length && state.queue.length) {
      const ext = state.queue.shift()!;
      state.selected = ext; state.activeNode = ext.dst; state.activeEdge = null; state.action = 'POP';
      emit(`Selected minimum extension ${ext.src} → ${ext.dst} (cost ${ext.cost}).`);
      if (Object.hasOwn(state.optimal, ext.dst)) {
        state.action = 'DISCARD'; state.activeNode = null; emit(`Stale path to ${ext.dst} skipped (already optimized).`);
        continue;
      }
      state.optimal[ext.dst] = { cost: ext.cost, parent: ext.src }; state.action = 'OPTIMIZED'; state.selected = null;
      emit(`Optimized ${ext.dst} with cost ${ext.cost}.`);
      extend(ext.dst);
    }
  } else {
    while (Object.keys(state.optimal).length < Object.keys(graph.nodes).length) {
      state.queue = []; state.selected = null;
      for (const edge of graph.edges) {
        const u = Object.hasOwn(state.optimal, edge.u), v = Object.hasOwn(state.optimal, edge.v);
        if (u === v || graph.directed && !u) continue;
        const src = u ? edge.u : edge.v, dst = u ? edge.v : edge.u;
        state.activeEdge = edge; state.activeNode = src; state.action = 'EDGE_FOUND';
        emit(`Found extension ${src} → ${dst} (cost ${state.optimal[src].cost + edge.w}).`);
        add({ src, dst, cost: state.optimal[src].cost + edge.w }, edge);
      }
      if (!state.queue.length) break;
      state.action = 'SELECTION'; state.activeNode = null; state.activeEdge = null; emit('Picking minimum extension.');
      const ext = state.queue[0]; state.selected = ext; state.activeNode = ext.dst; state.action = 'MIN_SELECTED';
      emit(`Minimum extension ${ext.src} → ${ext.dst} (cost ${ext.cost}).`);
      state.optimal[ext.dst] = { cost: ext.cost, parent: ext.src }; state.action = 'OPTIMIZED';
      emit(`Optimized ${ext.dst} with cost ${ext.cost}.`);
    }
  }
  state.activeNode = null; state.activeEdge = null; state.selected = null; state.sortingIndex = null; state.action = 'DONE';
  const unreachable = Object.keys(graph.nodes).length - Object.keys(state.optimal).length;
  emit(unreachable ? `Algorithm finished. ${unreachable} vertices unreachable from ${source}.` : 'All vertices optimized. Algorithm finished.');
  return steps;
}

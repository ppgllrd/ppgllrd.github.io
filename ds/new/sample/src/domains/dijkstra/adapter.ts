import type { CompiledScene, SceneCompiler } from '../../core/types';
import type { DijkstraResolved, DijkstraViewOptions } from './layout';
import { pathTo, type DijkstraState } from './model';

export const DijkstraSceneCompiler: SceneCompiler<DijkstraState, Record<string, never>, DijkstraViewOptions, DijkstraResolved> = {
  compile({ snapA, theme, hoveredRecordId, viewOpts }): CompiledScene {
    const scene: CompiledScene = { backConnectors: [], records: [], pointers: [], connectors: [], overlays: [] };
    if (!snapA) return scene;
    const state = snapA.state, graph = state.graph;
    const path = viewOpts.hoveredPath && state.optimal[viewOpts.hoveredPath] ? pathTo(state, viewOpts.hoveredPath) : [];
    graph.edges.forEach((edge, index) => {
      const a = graph.nodes[edge.u], b = graph.nodes[edge.v];
      if (!a || !b) return;
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
      const active = state.activeEdge?.u === edge.u && state.activeEdge.v === edge.v;
      const optimal = state.optimal[edge.v]?.parent === edge.u || !graph.directed && state.optimal[edge.u]?.parent === edge.v;
      const onPath = path.some((v, i) => i > 0 && (path[i - 1] === edge.u && v === edge.v ||
        !graph.directed && path[i - 1] === edge.v && v === edge.u));
      const color = onPath ? theme.TRAV_CONSIDERED : active ? theme.CHILD : optimal ? theme.PATH_EDGE : theme.EDGE;
      const x1 = a.x + dx / len * 26, y1 = a.y + dy / len * 26;
      const x2 = b.x - dx / len * 26, y2 = b.y - dy / len * 26;
      const reciprocal = graph.directed && graph.edges.some(e => e.u === edge.v && e.v === edge.u);
      const offsetX = reciprocal ? -dy / len * 24 : 0, offsetY = reciprocal ? dx / len * 24 : 0;
      for (let i = 1; i < 12; i++) {
        const t = i / 12;
        scene.records.push({ id: `edge-hit:${index}:${i}`, interactive: true, payload: { type: 'edge', index },
          shape: 'cells', x: a.x + dx * t + offsetX - 7, y: a.y + dy * t + offsetY - 7, w: 14, h: 14, cells: [] });
      }
      if (reciprocal) {
        scene.backConnectors!.push({ id: `edge:${index}`, route: 'bezierArrow', x1, y1, x2, y2, endX2: x2,
          cp1X: x1 + dx / 3 + offsetX * 1.5, cp1Y: y1 + dy / 3 + offsetY * 1.5,
          cp2X: x1 + dx * 2 / 3 + offsetX * 1.5, cp2Y: y1 + dy * 2 / 3 + offsetY * 1.5,
          color, lineWidth: onPath || active || optimal ? 4 : 2.5, head: 10 });
      } else {
        scene.backConnectors!.push({ id: `edge:${index}`, route: graph.directed ? 'straight' : 'line',
          x1, y1, x2, y2, color, lineWidth: onPath || active || optimal ? 4 : 2.5 });
      }
      scene.records.push({ id: `weight:${index}`, interactive: true, payload: { type: 'edge', index }, shape: 'cells',
        x: (a.x + b.x) / 2 + offsetX - 13, y: (a.y + b.y) / 2 + offsetY - 11, w: 26, h: 22,
        cells: [{ offsetX: 0, w: 26, fill: theme.BADGE_BG, radius: 4, text: String(edge.w), textColor: theme.TRAV_CONSIDERED, font: 'bold 14px sans-serif' }] });
    });
    for (const [id, point] of Object.entries(graph.nodes)) {
      const cost = state.optimal[id], active = state.activeNode === id;
      scene.records.push({ id: `node:${id}`, entityId: id, payload: { type: 'node', id }, interactive: true, shape: 'circle',
        x: point.x, y: point.y, r: 26, fill: active ? theme.HEAP_COMPARING : cost ? theme.NODE_VAL_BG : theme.NODE_PTR_BG,
        stroke: active ? theme.CHILD : cost ? theme.NODE_VAL_BG : theme.NODE_PTR_BG, lineWidth: active ? 3 : 2,
        text: id, textColor: theme.VAL_TEXT, font: `bold ${id.length > 4 ? 12 : 20}px sans-serif`,
        ringColor: hoveredRecordId === `node:${id}` ? theme.RING_FOCUS : null,
        tooltip: { text: cost ? `Vertex ${id} | Cost: ${cost.cost} | Path: ${pathTo(state, id).join(' → ')}` : `Vertex ${id} | Unoptimized`, color: theme.EDGE, anchorY: point.y - 40 } });
      if (cost) scene.records.push({ id: `cost:${id}`, interactive: false, shape: 'cells', x: point.x - 16, y: point.y - 54, w: 32, h: 20,
        cells: [{ offsetX: 0, w: 32, fill: theme.BADGE_BG, radius: 9, text: String(cost.cost), textColor: theme.TEXT_DARK, font: 'bold 12px monospace' }] });
    }
    return scene;
  }
};

import type { CompiledScene, SceneCompiler } from '../../core/types';
import type { TraversalState, TraversalStep } from './model';
import type { TraversalResolved, TraversalViewOptions } from './layout';

export const TraversalSceneCompiler: SceneCompiler<TraversalState, TraversalStep, TraversalViewOptions, TraversalResolved> = {
  compile({ snapA, theme, hoveredRecordId }): CompiledScene {
    const scene: CompiledScene = { records: [], pointers: [], connectors: [], dots: [], overlays: [] };
    if (!snapA) return scene;
    const { step, positions, treePositions } = snapA.resolved;
    const graphColors = (color: string) => color.toLowerCase() === '#ffff33' ? theme.TRAV_VISITED
      : color.toLowerCase() === '#cc99ff' ? theme.TRAV_CURRENT : theme.NODE_VAL_BG;
    const edgeColor = (color: string | { color: string }) => {
      const code = typeof color === 'string' ? color : color.color;
      return code.toLowerCase() === '#cc0000' ? theme.RED : code.toLowerCase() === '#7f00ff' ? theme.TRAV_CONSIDERED : theme.PTR_BLUE;
    };
    const edge = (id: string, from: { x: number; y: number }, to: { x: number; y: number }, color: string, width: number) => {
      const dx = to.x - from.x, dy = to.y - from.y, length = Math.hypot(dx, dy) || 1;
      scene.backConnectors!.push({ id, route: 'line', x1: from.x + dx / length * 24, y1: from.y + dy / length * 24,
        x2: to.x - dx / length * 24, y2: to.y - dy / length * 24, color, lineWidth: width });
    };
    scene.backConnectors = [];
    for (const e of step.graphEdgeUpdates) {
      const from = positions.get(e.from), to = positions.get(e.to);
      if (from && to) edge(`graph:${e.id}`, from, to, edgeColor(e.color), e.width);
    }
    for (const e of step.treeEdgeUpdates) {
      const from = treePositions.get(e.from), to = treePositions.get(e.to);
      if (from && to) edge(`tree:${e.id}`, from, to, theme.RED, 3);
    }
    for (const n of step.graphNodeUpdates) {
      const p = positions.get(n.id);
      if (!p) continue;
      scene.records.push({ id: `graph:${n.id}`, entityId: n.id, payload: n.id, interactive: true, shape: 'circle', x: p.x, y: p.y, r: 24,
        fill: graphColors(n.color.background), stroke: n.color.border.toLowerCase() === '#7f00ff' ? theme.TRAV_CONSIDERED : graphColors(n.color.border),
        lineWidth: n.borderWidth ?? 2, text: n.label.trim(), font: '700 18px Arial', textColor: theme.VAL_TEXT,
        ringColor: hoveredRecordId === `graph:${n.id}` ? theme.RING_FOCUS : null });
    }
    for (const n of step.treeNodeUpdates) {
      const p = treePositions.get(n.id);
      if (!p) continue;
      scene.records.push({ id: `tree:${n.id}`, entityId: n.id, interactive: true, shape: 'circle', x: p.x, y: p.y, r: 24,
        fill: theme.TRAV_VISITED, text: n.label.trim(), font: '700 18px Arial', textColor: theme.VAL_TEXT,
        tooltip: { text: n.title, color: theme.PTR_BLUE, anchorY: p.y - 24 } });
    }
    for (const [id, text, x] of [['graph-title', 'Graph', 420], ['tree-title', 'Traversal tree', 1050]] as const) {
      scene.records.push({ id, interactive: false, shape: 'cells', x, y: -15, w: 0, h: 0, cells: [],
        headerLabel: { text, offsetX: 0, offsetY: 0, font: 'bold 22px Arial', color: theme.TEXT_DARK, align: 'center' } });
    }
    return scene;
  }
};

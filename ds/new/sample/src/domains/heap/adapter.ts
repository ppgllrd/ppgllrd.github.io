import type {
  CompileContext,
  CompiledScene,
  SceneCompiler,
  SceneConnector,
  SceneGuide,
  SceneOverlay,
  SceneRecord
} from '../../core/types';
import { HEAP_GEOM, type HeapResolvedLayout, type HeapViewOptions } from './layout';
import { type HeapItem, type HeapTraceMeta, HeapUtils } from './model';

export const HeapSceneCompiler: SceneCompiler<
  ReadonlyArray<HeapItem>,
  HeapTraceMeta,
  HeapViewOptions,
  HeapResolvedLayout
> = {
  handlesInterpolation: false,

  compile(
    ctx: CompileContext<ReadonlyArray<HeapItem>, HeapTraceMeta, HeapViewOptions, HeapResolvedLayout>
  ): CompiledScene {
    const { snapA, theme, viewOpts, hoveredRecordId } = ctx;
    const guides: SceneGuide[] = [];
    const backConnectors: SceneConnector[] = [];
    const records: SceneRecord[] = [];
    const connectors: SceneConnector[] = [];
    const overlays: SceneOverlay[] = [];

    if (!snapA || snapA.resolved.nodes.length === 0) {
      return { guides, backConnectors, records, pointers: [], connectors, overlays };
    }

    const { nodes, maxDepth } = snapA.resolved;
    const meta = snapA.meta;
    const r = HEAP_GEOM.radius;

    for (let d = 0; d <= maxDepth; d++) {
      guides.push({ y: HEAP_GEOM.topY + d * HEAP_GEOM.levelH, label: `L${d}` });
    }

    const byIndex = new Map(nodes.map(n => [n.index, n]));

    // Tree edges
    for (const n of nodes) {
      if (n.index === 0) continue;
      const pIdx = HeapUtils.parentIdx(n.index);
      const p = byIndex.get(pIdx);
      if (!p) continue;

      const dx = n.treeX - p.treeX;
      const dy = n.treeY - p.treeY;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;

      const isActive =
        meta.activeIndices.includes(n.index) && meta.activeIndices.includes(pIdx);

      backConnectors.push({
        id: `hedge:${p.id}->${n.id}`,
        route: 'line',
        x1: p.treeX + ux * r,
        y1: p.treeY + uy * r,
        x2: n.treeX - ux * r,
        y2: n.treeY - uy * r,
        color: isActive ? theme.PATH_EDGE : theme.EDGE,
        lineWidth: isActive ? 4 : 2.5,
        roundCap: true,
        alpha: 1
      });
    }

    // Tree nodes & Array cells
    for (const n of nodes) {
      const role = meta.highlights.get(n.id) || 'DEFAULT';
      const fill = theme[role] || theme.DEFAULT;
      let textColor = '#FFFFFF';
      if (role === 'DEFAULT') textColor = theme.TEXT;
      else if (role === 'CHILD') textColor = theme.CHILD_TEXT;
      else if (role === 'FOUND') textColor = theme.FOUND_TEXT;

      const str = String(n.value);
      const fontSize = str.length <= 2 ? 20 : str.length === 3 ? 16 : 13;
      const treeRecId = `heap-tree:${n.id}`;
      const isHovered = hoveredRecordId === treeRecId || hoveredRecordId === `heap-arr:${n.id}`;

      records.push({
        id: treeRecId,
        entityId: n.id,
        payload: n,
        interactive: true,
        shape: 'circle',
        x: n.treeX,
        y: n.treeY,
        r,
        scale: 1,
        alpha: 1,
        fill,
        stroke: fill,
        lineWidth: 2.2,
        ringColor: isHovered ? theme.RING_FOCUS : null,
        text: str,
        textColor,
        font: `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`,
        badges: viewOpts.showIndices
          ? [
              {
                x: r * 0.72,
                y: -r * 0.72,
                r: 10,
                fill: theme.BADGE_BG,
                stroke: theme.EDGE,
                lineWidth: 1.2,
                text: String(n.index),
                textColor: theme.EDGE,
                font: '700 10px "IBM Plex Mono", monospace'
              }
            ]
          : [],
        hitBoxes: [{ shape: 'circle', offsetX: 0, offsetY: 0, r }],
        tooltip: {
          text: `Value: ${n.value} | Index: ${n.index} | Parent: ${n.index === 0 ? 'None (Root)' : HeapUtils.parentIdx(n.index)}`,
          color: theme.EDGE,
          anchorY: n.treeY - r
        }
      });

      if (viewOpts.showArray) {
        const arrRecId = `heap-arr:${n.id}`;
        records.push({
          id: arrRecId,
          entityId: n.id,
          payload: n,
          interactive: true,
          shape: 'cells',
          x: n.arrayX,
          y: n.arrayY,
          w: HEAP_GEOM.cellW,
          h: HEAP_GEOM.cellH,
          alpha: 1,
          ringColor: isHovered ? theme.RING_FOCUS : null,
          cells: [
            {
              offsetX: 0,
              w: HEAP_GEOM.cellW,
              h: HEAP_GEOM.cellH,
              fill,
              radius: 6,
              text: str,
              textColor,
              font: `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`,
              bottomLabel: viewOpts.showIndices ? `[${n.index}]` : undefined
            }
          ]
        });
      }
    }

    return {
      guides,
      backConnectors,
      records,
      pointers: [],
      connectors,
      overlays,
      bounds: snapA.resolved.bounds
    };
  }
};

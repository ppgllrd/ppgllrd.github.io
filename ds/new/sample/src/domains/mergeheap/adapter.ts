import type { CompiledScene, SceneCompiler, ThemePalette } from '../../core/types';
import type { HeapNode, HeapSnapshot } from './model';
import type { MergeHeapResolved, MergeHeapViewOptions } from './layout';

function nodeStyle(id: HeapNode['id'], meta: HeapSnapshot, theme: ThemePalette) {
  switch (meta.highlights.get(id)) {
    case 'COMPARE': return { fill: theme.HEAP_COMPARING, text: theme.HEAP_COMPARING_TEXT };
    case 'MINIMUM': return { fill: theme.FOUND, text: theme.FOUND_TEXT };
    case 'DELETE': return { fill: theme.DELETE, text: theme.HEAP_DELETE_TEXT };
    default: return meta.tree2Ids.has(id)
      ? { fill: theme.HEAP_NEW, text: theme.HEAP_NEW_TEXT }
      : { fill: theme.DEFAULT, text: theme.TEXT };
  }
}

export const MergeHeapSceneCompiler: SceneCompiler<HeapNode | null, HeapSnapshot, MergeHeapViewOptions, MergeHeapResolved> = {
  compile({ snapA, theme, viewOpts, hoveredRecordId }): CompiledScene {
    const scene: CompiledScene = { backConnectors: [], records: [], pointers: [], connectors: [], dots: [], overlays: [] };
    if (!snapA) return scene;
    const { positions, meta } = snapA.resolved;
    if (viewOpts.structView) {
      const roots = [...positions.values()].filter(p => p.parent === null && !p.node.isEmptySlot);
      if (!positions.size) scene.pointers.push({ id: 'root:empty', label: 'root', x: -9, y: 50, w: 18, h: 40,
        fill: theme.STRUCT_ROOT_BG, labelPosition: 'left', dotColor: theme.STRUCT_ARROW, dotR: 4.2, showDot: true });
      for (const root of roots) {
        const inactive = Boolean(meta.focusIndices && !meta.focusIndices.includes(root.rootIndex));
        const label = meta.slotLabels.get(root.node.id) ?? (roots.length === 1 ? 'root' : `H${root.rootIndex + 1}`);
        const pointerY = root.y - 78;
        scene.pointers.push({ id: `root:${String(root.node.id)}`, label, x: root.x - 9, y: pointerY - 20, w: 18, h: 40,
          fill: inactive ? theme.HEAP_INACTIVE_FILL : theme.STRUCT_ROOT_BG, labelPosition: 'left',
          labelColor: inactive ? theme.HEAP_INACTIVE_TEXT : theme.STRUCT_ROOT_TEXT,
          dotColor: inactive ? theme.HEAP_INACTIVE_TEXT : theme.STRUCT_ARROW, dotR: 4.2, showDot: true });
        scene.connectors.push({ id: `root-link:${String(root.node.id)}`, route: 'straight',
          x1: root.x, y1: pointerY, x2: root.x, y2: root.y - 20, color: inactive ? theme.HEAP_INACTIVE_EDGE : theme.STRUCT_ARROW, lineWidth: 2, head: 8 });
      }
    }
    for (const pos of positions.values()) {
      const { node, x, y } = pos;
      const id = String(node.id), inactive = Boolean(meta.focusIndices && !meta.focusIndices.includes(pos.rootIndex));
      const alpha = meta.activeIds && !meta.activeIds.has(node.id) ? 0.25 : 1;
      if (pos.parent !== null) {
        const parent = positions.get(pos.parent);
        if (parent) {
          if (viewOpts.structView) {
            scene.connectors.push({ id: `edge:${String(pos.parent)}:${id}`, route: 'straight',
              x1: parent.x + (pos.side === 'L' ? 14.25 : 33.75), y1: parent.y,
              x2: x, y2: y - (node.isEmptySlot ? 98 : 20), color: inactive ? theme.HEAP_INACTIVE_EDGE : theme.STRUCT_ARROW, lineWidth: 2, head: 8, alpha });
          } else {
            const dx = x - parent.x, dy = y - parent.y, length = Math.hypot(dx, dy) || 1;
            const path = meta.pathIds?.includes(node.id) && meta.pathIds.includes(parent.node.id);
            scene.backConnectors!.push({ id: `edge:${String(pos.parent)}:${id}`, route: 'line',
              x1: parent.x + dx / length * 28, y1: parent.y + dy / length * 28,
              x2: x - dx / length * 28, y2: y - dy / length * 28,
              color: inactive ? theme.HEAP_INACTIVE_EDGE : path ? theme.PATH_EDGE : theme.EDGE, lineWidth: path ? 4 : 2, alpha });
          }
          if (!node.isEmptySlot) for (const side of ['L', 'R'] as const) {
            if (!(side === 'L' ? node.unassignedLeft : node.unassignedRight)) continue;
            const dir = side === 'L' ? -1 : 1;
            const startX = viewOpts.structView ? x + (side === 'L' ? 14.25 : 33.75) : x + dir * 14;
            const startY = viewOpts.structView ? y : y + 23;
            scene.connectors.push({ id: `unassigned:${id}:${side}`, route: 'straight',
              x1: startX, y1: startY, x2: startX + dir * 14, y2: startY + 44,
              color: theme.EDGE, lineWidth: 2, dashed: true, showHead: false, alpha });
          }
        }
      }
      if (!node.isEmptySlot && viewOpts.showNulls) {
        for (const side of ['L', 'R'] as const) {
          if (side === 'L' ? node.left || node.unassignedLeft : node.right || node.unassignedRight) continue;
          if (viewOpts.structView) {
            scene.dots!.push({ id: `null:${id}:${side}`, x: x + (side === 'L' ? 14.25 : 33.75), y, r: 4.2, color: theme.NULL_LINK, alpha });
          } else {
            const dir = side === 'L' ? -1 : 1;
            scene.backConnectors!.push({ id: `null:${id}:${side}`, route: 'nullTick',
              x1: x + 14 * dir, y1: y + 23, x2: x + 37 * dir, y2: y + 43,
              color: meta.violationNull?.nodeId === node.id && meta.violationNull.side === side ? theme.DELETE : theme.NULL_LINK, alpha });
          }
        }
      }
      const visual = inactive ? { fill: theme.HEAP_INACTIVE_FILL, text: theme.HEAP_INACTIVE_TEXT } : nodeStyle(node.id, meta, theme);
      const label = meta.slotLabels.get(node.id);
      if (viewOpts.structView && node.isEmptySlot) {
        scene.pointers.push({ id: `node:${id}`, label: (label ?? 'null').replace(' (empty)', ''),
          x: x - 9, y: y - 98, w: 18, h: 40, fill: theme.STRUCT_ROOT_BG, labelPosition: 'left',
          dotColor: theme.STRUCT_ARROW, dotR: 4.2, showDot: true, alpha });
      } else if (viewOpts.structView) {
        scene.records.push({ id: `node:${id}`, entityId: node.id, payload: node, interactive: true, shape: 'cells', x: x - 45.75, y: y - 20,
          w: 91.5, h: 40, alpha, ringColor: hoveredRecordId === `node:${id}` ? theme.RING_FOCUS : null,
          cells: [
            { offsetX: 0, w: 18, fill: inactive ? theme.HEAP_INACTIVE_FILL : theme.STRUCT_ELEM_PTR_BG, dotColor: inactive ? theme.HEAP_INACTIVE_TEXT : theme.STRUCT_ARROW, dotR: 4.2, bottomLabel: 'elem' },
            { offsetX: 19.5, w: 30, fill: inactive ? theme.HEAP_INACTIVE_FILL : meta.weightHighlights.has(node.id) ? theme.CHILD : theme.STRUCT_HEIGHT_BG, text: String(node.weight), textColor: inactive ? theme.HEAP_INACTIVE_TEXT : theme.STRUCT_HEIGHT_TEXT, font: 'bold 14px sans-serif', bottomLabel: 'weight' },
            { offsetX: 51, w: 18, fill: inactive ? theme.HEAP_INACTIVE_FILL : theme.STRUCT_PTR_BG, dotColor: node.left ? inactive ? theme.HEAP_INACTIVE_TEXT : theme.STRUCT_ARROW : undefined, dotR: 4.2, bottomLabel: 'left' },
            { offsetX: 70.5, w: 18, fill: inactive ? theme.HEAP_INACTIVE_FILL : theme.STRUCT_PTR_BG, dotColor: node.right ? inactive ? theme.HEAP_INACTIVE_TEXT : theme.STRUCT_ARROW : undefined, dotR: 3, bottomLabel: 'right' }
          ],
          headerLabel: label ? { text: label, offsetX: 45, offsetY: -10, color: theme.TEXT, align: 'center' } : undefined });
        const valueWidth = Math.max(34, String(node.val).length * 11 + 12);
        scene.records.push({ id: `value:${id}`, interactive: false, shape: 'cells', x: x - 67.75 - valueWidth, y: y - 20, w: valueWidth, h: 40, alpha,
          cells: [{ offsetX: 0, w: valueWidth, fill: visual.fill, text: String(node.val), textColor: visual.text, font: 'bold 16px sans-serif' }] });
        scene.connectors.push({ id: `value-link:${id}`, route: 'straight', x1: x - 36.75, y1: y,
          x2: x - 67.75, y2: y, color: inactive ? theme.HEAP_INACTIVE_EDGE : theme.STRUCT_ARROW, head: 8, alpha });
      } else {
        scene.records.push({ id: `node:${id}`, entityId: node.id, payload: node, interactive: !node.isEmptySlot, shape: 'circle',
          x, y, r: 28, alpha, fill: node.isEmptySlot ? theme.BADGE_BG : visual.fill, stroke: node.isEmptySlot ? theme.EDGE : visual.fill,
          ringColor: hoveredRecordId === `node:${id}` ? theme.RING_FOCUS : null,
          text: String(node.val), textColor: node.isEmptySlot ? theme.TEXT : visual.text, font: 'bold 18px sans-serif',
          badges: node.isEmptySlot ? [] : [{ x: 21, y: -21, r: 11,
            fill: inactive ? theme.HEAP_INACTIVE_FILL : meta.weightHighlights.has(node.id) ? theme.CHILD : theme.BADGE_BG,
            stroke: inactive ? theme.HEAP_INACTIVE_EDGE : theme.EDGE,
            text: String(node.weight), textColor: inactive ? theme.HEAP_INACTIVE_TEXT : theme.TEXT, font: 'bold 10px sans-serif' }],
        });
        if (label) scene.records.push({ id: `label:${id}`, interactive: false, shape: 'cells', x, y: y - 43, w: 0, h: 0, cells: [], alpha,
          headerLabel: { text: label, offsetX: 0, offsetY: 0, color: theme.TEXT, align: 'center', font: 'bold 12px sans-serif' } });
      }
      if (meta.swapNodeIds?.has(node.id) && !inactive && !node.isEmptySlot) {
        const span = viewOpts.structView ? 38 : 30, arrowY = y + (viewOpts.structView ? 42 : 48);
        for (const dir of [-1, 1]) scene.connectors.push({ id: `swap:${id}:${dir}`, route: 'bezierArrow',
          x1: x - span * dir, y1: arrowY, x2: x + span * dir, endX2: x + span * dir, y2: arrowY,
          cp1X: x - span * dir / 3, cp1Y: arrowY + 26 / 3,
          cp2X: x + span * dir / 3, cp2Y: arrowY + 26 / 3,
          color: theme.ARROW, lineWidth: 2.8, head: 12, alpha });
      }
    }
    return scene;
  }
};

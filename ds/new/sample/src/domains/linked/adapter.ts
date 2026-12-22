import { lerp } from '../../core/sceneInterpolation';
import type { SceneCompiler, SceneRecord, ThemePalette } from '../../core/types';
import { SinglySceneCompiler, interpolateSinglyMeta } from '../singly/adapter';
import type { SinglyViewOptions } from '../singly/layout';
import type { SinglyListState } from '../singly/model';
import { LINKED_VISUAL, type LinkedTraceMeta } from './model';

type Point = { x: number; y: number };

function lastTarget(meta: LinkedTraceMeta): Point | undefined {
  const node = meta.nodes.find(n => n.id === meta.lastId);
  if (node) return { x: node.x, y: node.y + LINKED_VISUAL.node.cell };
  if (meta.lastTargetX !== undefined && meta.lastTargetY !== undefined) {
    return { x: meta.lastTargetX, y: meta.lastTargetY };
  }
  return undefined;
}

export function interpolateLinkedMeta(a: LinkedTraceMeta, b: LinkedTraceMeta, t: number): LinkedTraceMeta & { lastTip?: Point } {
  const interpolated = interpolateSinglyMeta(a, b, t, LINKED_VISUAL.pointerBox.centerX);
  const origin = {
    x: LINKED_VISUAL.struct.x + LINKED_VISUAL.struct.fieldWidth / 2,
    y: LINKED_VISUAL.struct.y + 1.5 * LINKED_VISUAL.node.cell
  };
  let from = lastTarget(a);
  let to = lastTarget(b);
  if (!from && to && a.lastId === null) from = origin;
  else if (from && !to && b.lastId === null && t < 0.96) to = origin;
  return {
    ...b,
    ...interpolated,
    lastTip: from && to ? { x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t) } : undefined
  };
}

function color(theme: ThemePalette, red?: boolean, green?: boolean, dangling?: boolean): string {
  return red ? theme.RED : green ? theme.GREEN : dangling ? theme.DANGLING : theme.PTR_BLUE;
}

export const LinkedSceneCompiler: SceneCompiler<SinglyListState, LinkedTraceMeta, SinglyViewOptions, LinkedTraceMeta> = {
  handlesInterpolation: true,
  compile(ctx) {
    const { snapA, snapB, t, theme } = ctx;
    const meta: (LinkedTraceMeta & { lastTip?: Point }) | undefined =
      snapA && snapB ? interpolateLinkedMeta(snapA.resolved, snapB.resolved, t) : snapA?.resolved;
    const scene = SinglySceneCompiler.compile({
      ...ctx,
      snapA: snapA && meta ? { ...snapA, meta, resolved: meta } : null,
      snapB: null
    });
    if (!meta) return scene;

    const { struct, node, pointerBox, stroke } = LINKED_VISUAL;
    const x = struct.x;
    const y = struct.y;
    const cell = node.cell;
    const w = struct.fieldWidth;
    const lastNode = meta.nodes.find(n => n.id === meta.lastId);
    const isDangling = Boolean(meta.lastDangling) ||
      (meta.lastId !== null && !lastNode && meta.lastTargetX !== undefined && meta.lastTargetY !== undefined);
    const lastColor = color(theme, meta.redPLast, meta.greenPLast, isDangling);
    const pListColor = meta.greenPList ? theme.GREEN : theme.LIST_ARROW;

    const field = (id: string, label: string, yy: number, fill: string): SceneRecord => ({
      id, x, y: yy, w, h: cell, shape: 'cells', interactive: false,
      leftLabel: { text: label, offsetX: -struct.labelOffsetX, offsetY: cell / 2, font: LINKED_VISUAL.fonts.structLabel, color: theme.TEXT_DARK },
      cells: [{ offsetX: 0, w, h: cell * struct.rowHeightFactor, radius: 7, fill }]
    });
    scene.records.push(field('struct:last', 'p_last', y + cell, theme.NODE_PTR_BG));
    const size = field('struct:size', 'size', y + 2 * cell, theme.NODE_VAL_BG);
    size.headerLabel = {
      text: String(meta.size), offsetX: w / 2, offsetY: cell / 2 + node.valueBaselineCorrection,
      font: '700 30px "Segoe UI", Arial, sans-serif', color: theme.VAL_TEXT, align: 'center', baseline: 'middle'
    };
    scene.records.push(size);
    scene.pointers = scene.pointers ?? [];
    scene.pointers.push({
      id: 'ptr:p_list', label: 'p_list', labelPosition: 'left', labelOffsetX: -20,
      labelOffsetY: 46, labelBaseline: 'alphabetic', labelFont: LINKED_VISUAL.fonts.structLabel,
      labelColor: theme.TEXT_DARK, x: x - struct.listPointerBoxOffsetX, y: y - struct.listPointerBoxOffsetY,
      w, h: cell, fill: theme.LIST_BG, radius: 7, dotColor: pListColor, dotR: struct.pointerDotRadius, showDot: true
    });
    scene.dots = scene.dots ?? [];
    scene.dots.push({ x: x + w / 2, y: y + 1.5 * cell, r: struct.pointerDotRadius, color: lastColor });
    scene.connectors = scene.connectors ?? [];
    scene.connectors.push({
      id: 'ptr:p_list:arrow', route: 'straight',
      x1: x - struct.listPointerDotOffsetX, y1: y - struct.listPointerDotOffsetY,
      x2: x, y2: y + struct.listPointerArrowTargetYOffset, color: pListColor,
      lineWidth: stroke.normalWidth, head: stroke.arrowHeadLength
    });
    const target = meta.lastTip ?? lastTarget(meta);
    if (target) {
      const base = {
        id: 'struct:last:arrow', x1: x + w / 2, y1: y + 1.5 * cell, x2: target.x, y2: target.y,
        color: lastColor, dashed: isDangling, lineWidth: stroke.normalWidth, head: stroke.arrowHeadLength
      };
      if ((meta.nodes.length === 1 || meta.straightPLastArrow || meta.lastId === null) && !meta.keepCurvedPLastArrow) {
        scene.connectors.push({ ...base, route: 'straight' });
      } else {
        scene.connectors.push({ ...base, route: 'tailArrow', offset: stroke.lastArrowHorizontalOffset, radius: 16 });
      }
    }
    for (const p of scene.pointers) {
      if (p.id === 'ptr:p_list') continue;
      p.w = pointerBox.width;
      if (p.labelPosition === 'top') {
        p.labelOffsetX = pointerBox.centerX;
        p.labelOffsetY = -pointerBox.auxLabelYOffset;
      } else p.labelFont = LINKED_VISUAL.fonts.pointerLabel;
    }
    for (const connector of scene.connectors) {
      if (connector.id.startsWith('ptr:') && connector.id !== 'ptr:p_list:arrow') connector.x1 += 1;
    }
    scene.overlays = scene.overlays ?? [];
    for (const overlay of scene.overlays) {
      if (overlay.kind === 'cross' && (overlay.id.startsWith('cross:aux:') || overlay.id.startsWith('cross:ptr:') || overlay.id === 'cross:pnode')) {
        overlay.w = pointerBox.width;
      } else if (overlay.kind === 'circleFlash' && overlay.id.startsWith('flash:ptr:')) {
        overlay.x += 1;
      }
    }
    if (meta.flashPLast) scene.overlays.push({ id: 'flash:plast', kind: 'circleFlash', x: x + w / 2, y: y + 1.5 * cell, r: 28 });
    if (meta.flashSize) scene.overlays.push({ id: 'flash:size', kind: 'circleFlash', x: x + w / 2, y: y + 2.5 * cell, r: 28 });
    return scene;
  }
};

import type { CompiledScene, SceneCompiler } from '../../core/types';
import { StackInterpolator } from './interpolation';
import { UNINITIALIZED, V, type LinkedStackState, type StackMeta } from './model';
import type { StackViewOptions } from './layout';

const interpolator = new StackInterpolator();

export const StackSceneCompiler: SceneCompiler<LinkedStackState, StackMeta, StackViewOptions, StackMeta> = {
  handlesInterpolation: true,
  compile({ snapA, snapB, t, theme, hoveredRecordId }): CompiledScene {
    const scene: CompiledScene = { records: [], pointers: [], connectors: [], dots: [], overlays: [] };
    if (!snapA) return scene;
    const s = snapB ? interpolator.interpolate(snapA.resolved, snapB.resolved, t) : snapA.resolved;
    const map = new Map(s.nodes.map(n => [n.id, n]));
    const color = (red: boolean | undefined, green: boolean | undefined) => red ? theme.RED : green ? theme.GREEN : theme.PTR_BLUE;
    const dot = (x: number, y: number, col: string, alpha = 1, id?: string) => scene.dots!.push({ x, y, r: 7.5, color: col, alpha, id });
    const arrow = (id: string, x1: number, y1: number, x2: number, y2: number, col: string, alpha = 1, amount = 0) => {
      if (Math.hypot(x2 - x1, y2 - y1) < 3) return;
      if (Math.abs(amount) < 0.005) scene.connectors.push({ id, route: 'straight', x1, y1, x2, y2, color: col, alpha, lineWidth: 3, head: 17 });
      else scene.connectors.push({ id, route: 'detour', x1, y1, x2, y2, color: col, alpha, amount, offset: V.detourOffset, lineWidth: 3, head: 17 });
    };
    const label = (id: string, text: string, x: number, y: number, font: string, align: CanvasTextAlign, alpha = 1) =>
      scene.records.push({ id, interactive: false, shape: 'cells', x, y, w: 0, h: 0, alpha, cells: [],
        headerLabel: { text, offsetX: 0, offsetY: 0, font, align, color: theme.TEXT_DARK, baseline: 'middle' } });
    const box = (id: string, x: number, y: number, fill: string, value?: string) =>
      scene.records.push({ id, interactive: false, shape: 'cells', x, y, w: V.cell, h: V.cell,
        cells: [{ offsetX: 0.873, offsetY: -0.873, w: 58.2, h: 58.2, fill, radius: 7,
          text: value, textColor: theme.VAL_TEXT, font: '700 30px "Segoe UI", Arial, sans-serif' }] });
    const sx = V.structX, sy = V.structY, c = V.cell;
    label('stack-label', 'stack', sx - 135, sy - 70, '26px monospace', 'right');
    box('stack-ref', sx - 125, sy - 108, theme.LIST_BG);
    dot(sx - 95, sy - 78, theme.LIST_ARROW);
    arrow('stack-ref-arrow', sx - 95, sy - 78, sx, sy + 8, theme.LIST_ARROW);
    label('top-label', 'top', sx - 16, sy + 30, '25px monospace', 'right');
    label('size-label', 'size', sx - 16, sy + 90, '25px monospace', 'right');
    box('top-box', sx, sy, theme.NODE_PTR_BG);
    box('size-box', sx, sy + c, theme.NODE_VAL_BG, String(s.size));
    const topColor = color(s.redStruct.includes('top'), s.greenStruct.includes('top'));
    dot(sx + 30, sy + 30, topColor);
    const top = s.topId === null ? undefined : map.get(s.topId);
    const topX = s.topTipX ?? top?.x;
    const topY = s.topTipY ?? (top ? top.y + c / 2 : undefined);
    if (topX !== undefined && topY !== undefined) {
      arrow('top-arrow', sx + 30, sy + 30, topX, topY, topColor, 1, s.topDetourAmount ?? (s.detourTop ? 1 : 0));
    }

    let current = s.topId;
    let bottom: number | null = null;
    const seen = new Set<number>();
    while (current !== null && !seen.has(current)) {
      seen.add(current);
      const node = map.get(current);
      if (!node) break;
      bottom = current;
      current = typeof node.next === 'number' ? node.next : null;
    }
    for (const n of s.nodes) {
      const a = n.alpha ?? 1, ey = n.y + V.elemOffsetY;
      const elemColor = color(s.redElement.includes(n.id), s.greenElement.includes(n.id));
      const nextColor = color(s.redNext.includes(n.id), s.greenNext.includes(n.id));
      const hovered = hoveredRecordId === `node:${n.id}`;
      const role = n.id === s.topId && n.id === bottom ? 'top-bottom' : n.id === s.topId ? 'top' : n.id === bottom ? 'bottom' : '';
      scene.records.push({
        id: `node:${n.id}`, entityId: n.id, payload: n, interactive: true, shape: 'cells',
        x: n.x, y: n.y, w: V.nodeW, h: c, alpha: a, ringColor: hovered ? theme.RING_FOCUS : null,
        cells: [
          { offsetX: 0.873, offsetY: V.elemOffsetY - 0.873, w: 58.2, h: 58.2, fill: theme.NODE_VAL_BG, radius: 7,
            text: String(n.e), textColor: theme.VAL_TEXT, font: `700 ${String(n.e).length > 4 ? 22 : 28}px "Segoe UI", Arial, sans-serif` },
          { offsetX: 0.873, offsetY: -0.873, w: 58.2, h: 58.2, fill: theme.NODE_PTR_BG, radius: 7 },
          { offsetX: c + 0.873, offsetY: -0.873, w: 58.2, h: 58.2, fill: theme.NODE_PTR_BG, radius: 7 }
        ],
        hitBoxes: [{ shape: 'rect', x: 0, y: 0, w: V.nodeW, h: c },
          { shape: 'rect', x: 0, y: V.elemOffsetY, w: c, h: c }],
        tooltip: { text: `${n.e}${role ? ` | ${role}` : ''}`, color: theme.PTR_BLUE, anchorY: ey }
      });
      if (role) label(`role:${n.id}`, role, n.x + c, n.y + c + 18, '20px monospace', 'center', a);
      dot(n.x + 30, n.y + 30, elemColor, a, `element:${n.id}`);
      arrow(`element:${n.id}`, n.x + 30, n.y + 30, n.x + 30, ey + c, elemColor, a);
      if (n.next !== UNINITIALIZED) {
        dot(n.x + 90, n.y + 30, nextColor, a, `next:${n.id}`);
        const target = n.next === null ? undefined : map.get(n.next);
        const tx = n.nextTipX ?? target?.x;
        const ty = n.nextTipY ?? (target ? target.y + 30 : undefined);
        if (tx !== undefined && ty !== undefined) {
          arrow(`next:${n.id}`, n.x + 90, n.y + 30, tx, ty, nextColor, a, n.detourAmount ?? (n.detourNext ? 1 : 0));
        }
      }
      if (s.flashNew.includes(n.id)) scene.overlays.push({ id: `new:${n.id}`, kind: 'linkedNodeFlash', x: n.x, y: n.y, cell: c, nodeWidth: V.nodeW, elementOffsetY: V.elemOffsetY });
      if (s.flashNext === n.id) scene.overlays.push({ id: `flash-next:${n.id}`, kind: 'circleFlash', x: n.x + 90, y: n.y + 30, r: 29 });
      if (s.flashElement.includes(n.id)) scene.overlays.push({ id: `flash-element:${n.id}`, kind: 'boxFlash', x: n.x - 2, y: ey - 2, w: c + 4, h: c + 4 });
      if (s.crossNodes.includes(n.id)) scene.overlays.push({ id: `cross:${n.id}`, kind: 'cross', x: n.x, y: n.y, w: V.nodeW, h: c });
    }
    if (s.pnode) {
      const p = s.pnode, a = p.alpha ?? 1, col = color(s.redPNode, s.greenPNode);
      scene.pointers.push({ id: 'new-node', label: p.label || 'newNode', x: p.x, y: p.y, w: V.ptrW, h: V.ptrH,
        fill: theme.NODE_PTR_BG, labelPosition: 'left', labelOffsetX: -12, labelOffsetY: 38,
        labelFont: '22px monospace', labelColor: theme.TEXT_DARK, labelBaseline: 'alphabetic', dotColor: col, dotR: 7.5, alpha: a });
      const target = p.target === null ? undefined : map.get(p.target);
      const tx = p.tipX ?? target?.x, ty = p.tipY ?? (target ? target.y + c / 2 : undefined);
      if (tx !== undefined && ty !== undefined) arrow('new-node-arrow', p.x + 30, p.y + 30, tx, ty, col, a);
      if (s.flashPNode) scene.overlays.push({ id: 'flash-pnode', kind: 'circleFlash', x: p.x + 30, y: p.y + 30 });
      if (s.flashPNodeCross) scene.overlays.push({ id: 'cross-pnode', kind: 'cross', x: p.x, y: p.y, w: V.ptrW, h: V.ptrH });
    }
    if (s.flashStruct.includes('top')) scene.overlays.push({ id: 'flash-top', kind: 'circleFlash', x: sx + 30, y: sy + 30, r: 28 });
    if (s.flashStruct.includes('size')) scene.overlays.push({ id: 'flash-size', kind: 'circleFlash', x: sx + 30, y: sy + 90, r: 28 });
    return scene;
  }
};

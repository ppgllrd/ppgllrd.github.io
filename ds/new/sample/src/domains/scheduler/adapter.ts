import type { CompiledScene, SceneCompiler, ThemePalette } from '../../core/types';
import { SchedulerInterpolator } from './interpolation';
import { UNINITIALIZED, V, type SchedulerMeta, type SchedulerState } from './model';
import type { SchedulerViewOptions } from './layout';

const interpolator = new SchedulerInterpolator();

export const SchedulerSceneCompiler: SceneCompiler<SchedulerState, SchedulerMeta, SchedulerViewOptions, SchedulerMeta> = {
  handlesInterpolation: true,
  compile({ snapA, snapB, t, theme, hoveredRecordId }): CompiledScene {
    const scene: CompiledScene = { records: [], pointers: [], connectors: [], dots: [], overlays: [] };
    if (!snapA) return scene;
    const s = snapB ? interpolator.interpolate(snapA.resolved, snapB.resolved, t) : snapA.resolved;
    const nodes = new Map(s.nodes.map(n => [n.uid, n]));
    const last = interpolator.resolveLastBox(s, nodes);
    const color = (red: boolean | undefined, green: boolean | undefined, dangling?: boolean) =>
      red ? theme.RED : green ? theme.GREEN : dangling ? theme.DANGLING : theme.PTR_BLUE;
    const arrow = (id: string, x1: number, y1: number, x2: number, y2: number, col: string, dashed = false, alpha = 1) =>
      scene.connectors.push({ id, route: 'straight', x1, y1, x2, y2, color: col, dashed, alpha, lineWidth: 3, head: 20 });
    const label = (id: string, text: string, x: number, y: number, font: string, col: string, align: CanvasTextAlign, alpha = 1) =>
      scene.records.push({ id, interactive: false, shape: 'cells', x, y, w: 0, h: 0, alpha, cells: [],
        headerLabel: { text, offsetX: 0, offsetY: 0, font, color: col, align, baseline: 'middle' } });
    const task = (id: string, data: { id: number; name: string; quantum: number }, x: number, y: number, alpha: number) => {
      (['id', 'name', 'quantum'] as const).forEach((key, i) => {
        const rowY = y + i * (V.nodeH / 3);
        const val = String(data[key]);
        const fontSize = key === 'name' ? (val.length > 14 ? 12 : val.length > 10 ? 14 : 17) : 17;
        scene.records.push({ id: `${id}:${key}`, interactive: false, shape: 'cells', x, y: rowY, w: V.taskW, h: 48, alpha,
          cells: [{ offsetX: 0, w: V.taskW, h: 48, fill: theme.SONG_BG, radius: 7 }] });
        label(`${id}:${key}:label`, key, x + 9, rowY + 24, '15px monospace', theme.TEXT_DARK, 'left', alpha);
        label(`${id}:${key}:value`, val, x + V.taskW - 10, rowY + 24, `700 ${fontSize}px "Segoe UI", Arial, sans-serif`, theme.SONG_TEXT, 'right', alpha);
      });
    };
    const pointer = (id: string, text: string, x: number, y: number, w: number, h: number, col: string, alpha = 1, dotAlpha = 1) =>
      scene.pointers.push({ id, label: text, x, y, w, h, fill: theme.NODE_PTR_BG, radius: 7, alpha,
        labelPosition: 'left', labelOffsetX: text === 'p_last' ? -14 : -12, labelOffsetY: h / 2,
        labelFont: `${text === 'p_last' ? 21 : 19}px monospace`, labelColor: theme.TEXT_DARK,
        showDot: dotAlpha > 0.01, dotAlpha, dotColor: col, dotR: 7.5 });

    const lastColor = color(s.redLast, s.greenLast, s.lastDangling);
    pointer('last', 'p_last', last.x, last.y, V.lastBoxW, V.lastBoxH, lastColor);
    const lastNode = s.lastUid == null ? undefined : nodes.get(s.lastUid);
    const lastTarget = lastNode ?? s.lastTarget ?? s.pLastAnchor ?? (s.lastUid == null ? undefined : s.ghost?.[s.lastUid]);
    const lastX = s.lastTipX ?? (s.lastUid != null ? lastTarget?.x : undefined);
    const lastY = s.lastTipY ?? (s.lastUid != null ? lastTarget?.y : undefined);
    if (lastX !== undefined && lastY !== undefined) arrow('last-arrow', last.x + V.lastBoxW / 2, last.y + V.lastBoxH / 2,
      lastX, lastY, lastColor, s.lastDangling);
    for (const n of s.nodes) {
      const a = n.alpha ?? 1;
      task(`node:${n.uid}`, n, n.x, n.y, a);
      const ptrX = n.x + V.taskW + 3;
      scene.records.push({ id: `node:${n.uid}:hit`, entityId: n.uid, payload: n, interactive: true, shape: 'cells',
        x: n.x, y: n.y, w: V.nodeW, h: V.nodeH, alpha: a,
        ringColor: hoveredRecordId === `node:${n.uid}:hit` ? theme.RING_FOCUS : null,
        cells: [{ offsetX: V.taskW + 3, w: V.ptrCellW, h: V.nodeH, fill: theme.NODE_PTR_BG, radius: 7 }],
        hitBoxes: [{ shape: 'rect', x: 0, y: 0, w: V.nodeW, h: V.nodeH }],
        tooltip: { text: `#${n.id} "${n.name}" (q=${n.quantum})`, color: theme.PTR_BLUE, anchorY: n.y } });
      label(`node:${n.uid}:next-label`, 'p_next', ptrX + V.ptrCellW / 2, n.y - 14, '15px monospace', theme.TEXT_DARK, 'center', a);
      const col = color(s.redNext.includes(n.uid), s.greenNext.includes(n.uid), n.danglingNext);
      const nx = ptrX + V.ptrCellW / 2, ny = n.y + V.nodeH / 2;
      if (n.next !== UNINITIALIZED) scene.dots!.push({ x: nx, y: ny, r: 7.5, color: col, alpha: a });
      const wrap = (id: string, x: number, y: number, nodeY: number, dashed: boolean, alpha: number) =>
        scene.connectors.push({ id, route: 'wrapArrow', x1: nx, y1: ny, x2: x, y2: y,
          bottom: Math.max(n.y + V.nodeH + 42, nodeY + V.nodeH + 42), color: col, dashed, alpha });
      if (n.oldWrapTip && (n.oldWrapAlpha ?? 0) > 0.02) wrap(`old-link:${n.uid}`, n.oldWrapTip.x, n.oldWrapTip.y,
        n.oldWrapTip.nodeY, n.oldWrapTip.dangling, a * (n.oldWrapAlpha ?? 1));
      if (n.next !== UNINITIALIZED && n.next !== null) {
        const dest = nodes.get(n.next);
        const ghost = s.ghost?.[n.next];
        const x = n.nextTipX ?? dest?.x ?? n.nextTargetX ?? ghost?.x;
        const targetY = dest?.y ?? n.nextTargetY ?? ghost?.y;
        const isWrap = n.nextWrapOverride ?? (x !== undefined && x <= n.x);
        const y = n.nextTipY ?? (targetY === undefined ? undefined : targetY + (isWrap ? V.nodeH / 2 : 0));
        if (x !== undefined && y !== undefined) {
          const opacity = a * (n.nextGrowAlpha ?? n.nextFadeInAlpha ?? 1);
          const dangling = !!n.danglingNext || (!dest && targetY !== undefined);
          if (isWrap) wrap(`link:${n.uid}`, x, y, n.nextTargetNodeY ?? targetY ?? y - V.nodeH / 2, dangling, opacity);
          else arrow(`link:${n.uid}`, nx, ny, x, y, col, dangling, opacity);
        }
      }
      if (s.flashNodes.includes(n.uid)) scene.overlays.push({ id: `flash-node:${n.uid}`, kind: 'boxFlash', x: n.x - 8, y: n.y - 8, w: V.nodeW + 16, h: V.nodeH + 16 });
      if (s.flashTaskFields.includes(n.uid)) scene.overlays.push({ id: `flash-task:${n.uid}`, kind: 'boxFlash', x: n.x - 5, y: n.y - 5, w: V.taskW + 10, h: V.nodeH + 8 });
      if (s.flashNext === n.uid) scene.overlays.push({ id: `flash-next:${n.uid}`, kind: 'circleFlash', x: nx, y: ny, r: 30 });
      if (s.crossNodes.includes(n.uid)) scene.overlays.push({ id: `cross-node:${n.uid}`, kind: 'cross', x: n.x, y: n.y, w: V.nodeW, h: V.nodeH });
    }
    if (s.flashLast) scene.overlays.push({ id: 'flash-last', kind: 'circleFlash', x: last.x + V.lastBoxW / 2, y: last.y + V.lastBoxH / 2, r: 30 });
    for (const p of s.ptrs) {
      const target = typeof p.target === 'number' ? nodes.get(p.target) : undefined;
      const dangling = !!p.forceDangling || (typeof p.target === 'number' && !target && p.targetX !== undefined);
      const col = color(s.redPtrs.includes(p.label), s.greenPtrs.includes(p.label), dangling);
      pointer(`ptr:${p.label}`, p.label, p.x, p.y, V.ptrBoxW, V.ptrBoxH, col, p.alpha, p.dotAlpha ?? (p.target === UNINITIALIZED ? 0 : 1));
      const x = p.tipX ?? target?.x ?? (dangling ? p.targetX : undefined);
      const y = p.tipY ?? target?.y ?? (dangling ? p.targetY : undefined);
      if (x !== undefined && y !== undefined) arrow(`ptr-arrow:${p.label}`, p.x + V.ptrBoxW / 2, p.y + V.ptrBoxH / 2, x, y, col, dangling, p.alpha);
      if (s.flashPtrs.includes(p.label)) scene.overlays.push({ id: `flash-ptr:${p.label}`, kind: 'circleFlash', x: p.x + V.ptrBoxW / 2, y: p.y + V.ptrBoxH / 2, r: 30 });
      if (s.crossPtrs.includes(p.label)) scene.overlays.push({ id: `cross-ptr:${p.label}`, kind: 'cross', x: p.x, y: p.y, w: V.ptrBoxW, h: V.ptrBoxH });
    }
    for (const sc of s.scalars) {
      const w = sc.width ?? 58, h = sc.height ?? 58;
      scene.records.push({ id: `scalar:${sc.label}`, interactive: false, shape: 'cells', x: sc.x, y: sc.y, w, h, alpha: sc.alpha,
        headerLabel: { text: sc.label, offsetX: w / 2, offsetY: -16, color: theme.TEXT_DARK, font: '18px monospace', baseline: 'middle' },
        cells: [{ offsetX: 0, w, h, fill: theme.SCHEDULER_SCALAR_BG, radius: 7, text: String(sc.value), textOffsetY: 0,
          textColor: theme.VAL_TEXT, font: '700 24px "Segoe UI", Arial, sans-serif' }] });
      if (s.flashScalars.includes(sc.label)) scene.overlays.push({ id: `flash-scalar:${sc.label}`, kind: 'boxFlash', x: sc.x - 5, y: sc.y - 5, w: w + 10, h: h + 10 });
      if (s.crossScalars.includes(sc.label)) scene.overlays.push({ id: `cross-scalar:${sc.label}`, kind: 'cross', x: sc.x, y: sc.y, w, h });
    }
    if (s.copy) {
      const p = s.copy, x = p.taskX ?? p.x + 105, y = p.taskY ?? p.y - 45, a = p.alpha ?? 1;
      task('copy', p.task, x, y, a);
      pointer('copy-pointer', p.label || 'p_task', p.x, p.y, V.ptrBoxW, V.ptrBoxH, theme.PTR_BLUE, a);
      arrow('copy-arrow', p.x + V.ptrBoxW / 2, p.y + V.ptrBoxH / 2, x, y + V.nodeH / 2, theme.PTR_BLUE, false, a);
      if (s.crossCopy) scene.overlays.push({ id: 'cross-copy', kind: 'cross', x: p.x, y: p.y, w: V.ptrBoxW, h: V.ptrBoxH });
    }
    if (s.message) {
      const cx = s.nodes.length ? (s.nodes[0].x + s.nodes[s.nodes.length - 1].x + V.nodeW) / 2 : V.pointerX + 220;
      const bottom = s.nodes.length ? Math.max(...s.nodes.map(n => n.y + V.nodeH)) : V.originY + V.nodeH;
      scene.overlays.push({ id: 'message', kind: 'pill', x: cx, y: bottom + 94, h: 36, padX: 14, radius: 8,
        fill: theme.PILL_BG, stroke: theme.PILL_BORDER, lineWidth: 1.5, text: s.message,
        textColor: theme.RED, font: '600 17px "Segoe UI", Arial, sans-serif' });
    }
    return scene;
  }
};

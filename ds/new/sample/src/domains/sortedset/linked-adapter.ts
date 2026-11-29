import type { CompiledScene, ThemePalette } from '../../core/types';
import { renderLinkedSnapshot, type LinkedObject, type LinkedSnapshot } from './linked-source';

function mixObjects(before: LinkedObject[], after: LinkedObject[], t: number): LinkedObject[] {
  const a = new Map(before.map(o => [o.id, o])), b = new Map(after.map(o => [o.id, o]));
  const sources = new Set(after.flatMap(o => o.fromId ? [o.fromId] : [])), result: LinkedObject[] = [];
  for (const id of new Set([...a.keys(), ...b.keys()])) {
    const target = b.get(id), source = a.get(id) ?? (target?.fromId ? a.get(target.fromId) : undefined);
    if (source && target) {
      const mixed = { ...target };
      for (const key of ['x', 'y', 'x1', 'y1', 'x2', 'y2', 'w', 'h', 'r', 'alpha', 'lineWidth'] as const) {
        const x = source[key], y = target[key];
        if (x !== undefined && y !== undefined) mixed[key] = x + (y - x) * t;
      }
      if (source.points && target.points && source.points.length === target.points.length) {
        mixed.points = target.points.map((point, i) => ({
          x: source.points![i].x + (point.x - source.points![i].x) * t,
          y: source.points![i].y + (point.y - source.points![i].y) * t
        }));
      } else if (target.points?.length === 4 && source.x1 !== undefined && source.y1 !== undefined && source.x2 !== undefined && source.y2 !== undefined) {
        mixed.points = target.points.map((point, i) => {
          const x = source.x1! + (source.x2! - source.x1!) * i / 3;
          const y = source.y1! + (source.y2! - source.y1!) * i / 3;
          return { x: x + (point.x - x) * t, y: y + (point.y - y) * t };
        });
      } else if (source.points?.length === 4 && target.x1 !== undefined && target.y1 !== undefined && target.x2 !== undefined && target.y2 !== undefined && t < 1) {
        mixed.kind = 'polylineArrow';
        mixed.points = source.points.map((point, i) => {
          const x = target.x1! + (target.x2! - target.x1!) * i / 3;
          const y = target.y1! + (target.y2! - target.y1!) * i / 3;
          return { x: point.x + (x - point.x) * t, y: point.y + (y - point.y) * t };
        });
      }
      result.push(mixed);
    } else if (target) {
      result.push({ ...target, alpha: (target.alpha ?? 1) * Math.min(1, t / 0.95) });
    } else if (source && !sources.has(id) && t < 0.95 && !['flashRect', 'flashCircle', 'lFlash'].includes(source.kind)) {
      result.push({ ...source, alpha: (source.alpha ?? 1) * (1 - t / 0.95) });
    }
  }
  return result;
}

export function compileLinked(snapshot: LinkedSnapshot, theme: ThemePalette, hoveredRecordId: string | null,
  next?: LinkedSnapshot, t = 0): CompiledScene {
  const scene: CompiledScene = { backConnectors: [], records: [], pointers: [], connectors: [], dots: [], overlays: [] };
  const rendered = renderLinkedSnapshot(snapshot, theme);
  scene.bounds = { ...rendered.bounds, hasNodes: true };
  const objects = next ? mixObjects(rendered.objects, renderLinkedSnapshot(next, theme).objects, t) : rendered.objects;
  for (const o of objects) {
    const color = o.style?.stroke || theme.PTR_BLUE;
    if (o.kind === 'rect' && o.x !== undefined && o.y !== undefined && o.w !== undefined && o.h !== undefined) {
      scene.records.push({ id: o.id, interactive: Boolean(o.hit), entityId: o.hit?.nodeId, payload: o.hit?.value,
        shape: 'cells', x: o.x, y: o.y, w: o.w, h: o.h, alpha: o.alpha,
        ringColor: hoveredRecordId === o.id && o.hit ? theme.RING_FOCUS : null,
        cells: [{ offsetX: 0, w: o.w, h: o.h, fill: o.style?.fill || 'transparent', stroke: o.style?.stroke || undefined,
          radius: o.radius, lineWidth: o.lineWidth }] });
    } else if (o.kind === 'text' && o.x !== undefined && o.y !== undefined) {
      scene.records.push({ id: o.id, interactive: false, shape: 'cells', x: o.x, y: o.y, w: 0, h: 0, alpha: o.alpha, cells: [],
        headerLabel: { text: String(o.text ?? ''), offsetX: 0, offsetY: 0, font: o.style?.font,
          color: o.style?.fill || theme.TEXT_DARK, align: o.style?.align, baseline: o.style?.baseline } });
    } else if (o.kind === 'circle' && o.x !== undefined && o.y !== undefined && o.r !== undefined) {
      scene.records.push({ id: o.id, interactive: false, shape: 'circle', x: o.x, y: o.y, r: o.r,
        fill: o.style?.fill || theme.PTR_BLUE, stroke: o.style?.fill || theme.PTR_BLUE, alpha: o.alpha });
    } else if (o.kind === 'arrow' && o.x1 !== undefined && o.y1 !== undefined && o.x2 !== undefined && o.y2 !== undefined) {
      scene.connectors.push({ id: o.id, route: 'straight', x1: o.x1, y1: o.y1, x2: o.x2, y2: o.y2,
        color, lineWidth: o.lineWidth, alpha: o.alpha });
    } else if (o.kind === 'polylineArrow' && o.points && o.points.length >= 2) {
      const points = o.points;
      if (points.length === 4 && (o.id.startsWith('link:') || o.id === 'a:first')) {
        scene.connectors.push({ id: o.id, route: 'detour', x1: points[0].x, y1: points[0].y,
          x2: points[3].x, y2: points[3].y, amount: 1, offset: points[1].y - points[0].y, color, alpha: o.alpha });
      } else {
        for (let i = 1; i < points.length; i++) scene.connectors.push({
          id: `${o.id}:${i}`, route: i === points.length - 1 ? 'straight' : 'line',
          x1: points[i - 1].x, y1: points[i - 1].y, x2: points[i].x, y2: points[i].y, color, lineWidth: o.lineWidth, alpha: o.alpha
        });
      }
    } else if (o.kind === 'flashCircle' && o.x !== undefined && o.y !== undefined && o.r !== undefined) {
      scene.overlays.push({ id: o.id, kind: 'circleFlash', x: o.x, y: o.y, r: o.r });
    } else if (o.kind === 'flashRect' && o.x !== undefined && o.y !== undefined && o.w !== undefined && o.h !== undefined) {
      scene.overlays.push({ id: o.id, kind: 'boxFlash', x: o.x, y: o.y, w: o.w, h: o.h });
    } else if (o.kind === 'cross' && o.x !== undefined && o.y !== undefined && o.w !== undefined && o.h !== undefined) {
      scene.overlays.push({ id: o.id, kind: 'cross', x: o.x, y: o.y, w: o.w, h: o.h });
    } else if (o.kind === 'lFlash' && o.x !== undefined && o.y !== undefined && o.cell !== undefined && o.nodeW !== undefined && o.elemY !== undefined) {
      scene.overlays.push({ id: o.id, kind: 'linkedNodeFlash', x: o.x, y: o.y, cell: o.cell, nodeWidth: o.nodeW,
        elementOffsetY: o.elemY - o.y });
    }
  }
  return scene;
}

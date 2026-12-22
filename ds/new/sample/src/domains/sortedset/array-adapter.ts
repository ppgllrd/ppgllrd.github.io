import type { CompiledScene, ThemePalette } from '../../core/types';
import { JavaArrayListLayout } from '../javaarraylist/layout';
import { JavaArrayListSceneCompiler } from '../javaarraylist/adapter';
import type { JavaArrayListSnapshot, JavaArrayListState } from '../javaarraylist/model';
import { interpolateScenes } from '../../core/sceneInterpolation';
import type { ArrayCustomObject, ArraySnapshot } from './array-source';

const colors = (theme: ThemePalette): Record<string, string> => ({
  '$b': theme.PTR_BLUE, '$g': theme.NODE_VAL_BG, '$c': theme.NODE_PTR_BG,
  '$p': theme.LIST_BG, '$v': theme.LIST_ARROW, '$r': theme.RED, '$k': theme.TEXT_DARK,
  '$y': theme.ARRAY_UNUSED_BG, '$green': theme.GREEN, '$greenLabel': theme.ARRAY_LABEL_NEW,
  '$orangeLabel': theme.DANGLING, '$valueText': theme.VAL_TEXT, '$tooltipBg': theme.PILL_BG,
  '$muted': theme.ARRAY_UNUSED_TEXT
});

function resolveArray(raw: ArraySnapshot) {
  if (!raw.cells || raw.size === undefined || raw.capacity === undefined || !raw.values || !raw.logicalStorage) {
    throw new Error('Invalid sorted array snapshot');
  }
  const meta: JavaArrayListSnapshot = { ...raw, cells: raw.cells, size: raw.size, capacity: raw.capacity,
    values: raw.values, logicalStorage: raw.logicalStorage,
    greenList: raw.greenSet, redElements: raw.redArrayPointer,
    greenObjectArrows: [...(raw.greenObjectArrows ?? []), ...(raw.greenReferenceCells ?? [])],
    redObjectArrows: [...(raw.redObjectArrows ?? []), ...(raw.redReferenceCells ?? [])] };
  const state: JavaArrayListState = { values: raw.values, capacity: raw.capacity, storage: raw.logicalStorage };
  const snapshot = { state, meta, text: raw.text, pause: Boolean(raw.pause), visualOnly: raw.visualOnly, keepStatus: false };
  return { ...snapshot, resolved: JavaArrayListLayout.resolve(snapshot, {}) };
}

function compileArrayBase(raw: ArraySnapshot, theme: ThemePalette, hoveredRecordId: string | null,
  next?: ArraySnapshot, t = 1): CompiledScene {
  const scene = JavaArrayListSceneCompiler.compile({ snapA: resolveArray(raw), snapB: next ? resolveArray(next) : null,
    t, rawMorphProgress: t, playbackState: 'IDLE', theme, viewOpts: {}, hoveredRecordId, dimGroupIds: null });
  const setPointer = scene.pointers.find(pointer => pointer.id === 'list');
  if (setPointer) setPointer.label = 'set';
  for (const record of scene.records) {
    if (!/^(cell:|ghost:|object:|iterator-index:|struct:size$)/.test(record.id)) continue;
    for (const cell of record.cells ?? []) {
      if (cell.text === undefined) continue;
      const base = record.id === 'struct:size' ? 30 : 28, length = cell.text.length;
      const size = length <= 2 ? base : Math.round(base * (length === 3 ? 0.8 : length === 4 ? 0.64 : 0.52));
      cell.font = `700 ${size}px "Segoe UI", Arial, sans-serif`;
    }
  }
  const current = next ?? raw;
  for (const cell of current.cells ?? []) {
    if (!current.range || cell.i < current.range[0] || cell.i > current.range[1] || cell.i >= (current.size ?? 0)) continue;
    const record = scene.records.find(record => record.id === `cell:${cell.id}`);
    if (record?.cells?.[0]) record.cells[0].stroke = theme.GREEN;
  }
  return scene;
}

export function compileArray(raw: ArraySnapshot, theme: ThemePalette, hoveredRecordId: string | null,
  includeBase = true): CompiledScene {
  const palette = colors(theme);
  const color = (value: string | undefined, fallback: string) => value ? palette[value] ?? value : fallback;
  const scene: CompiledScene = includeBase && !raw.customObjects
    ? compileArrayBase(raw, theme, hoveredRecordId)
    : { records: [], pointers: [], connectors: [], dots: [], overlays: [] };
  const objects: ArrayCustomObject[] = [...(raw.customObjects ?? [])];
  if (raw.finder) {
    const { x, y, found, index } = raw.finder;
    objects.push(
      { id: 'finder:label', kind: 'text', x: x - 105, y: y - 55, text: 'finder', font: '24px monospace', align: 'right', fill: '$k' },
      { id: 'finder:ref', kind: 'rect', x: x - 90, y: y - 90, w: 58, h: 58, fill: '$p' },
      { id: 'finder:dot', kind: 'circle', x: x - 61, y: y - 61, r: 8, fill: '$v' },
      { id: 'finder:arrow', kind: 'arrow', x1: x - 61, y1: y - 61, x2: x, y2: y, color: '$v' },
      ...(['found', 'index'] as const).flatMap((key, i): ArrayCustomObject[] => [
        { id: `finder:${key}:label`, kind: 'text', x: x - 16, y: y + i * 58 + 29, text: key, font: '21px monospace', align: 'right', fill: '$k' },
        { id: `finder:${key}:rect`, kind: 'rect', x, y: y + i * 58, w: 58, h: 56, fill: '$g' },
        { id: `finder:${key}:value`, kind: 'text', x: x + 29, y: y + i * 58 + 31, text: String((key === 'found' ? found : index) ?? '?'), font: '700 20px sans-serif', fill: '$valueText' }
      ]));
    if (raw.flashFinder === 'found' || raw.flashFinder === 'index') objects.push({ id: 'finder:flash', kind: 'flashCircle',
      x: x + 29, y: y + (raw.flashFinder === 'index' ? 87 : 29), r: 26 });
  }
  for (const box of raw.searchBoxes ?? []) {
    const text = `${box.label}=${box.i}`, width = Math.max(50, text.length * 8 + 12), x = box.x + 29 - width / 2;
    objects.push({ id: `${box.label}:box`, kind: 'rect', x, y: box.y, w: width, h: 24, fill: box.fill, stroke: box.color, lineWidth: 2 },
      { id: `${box.label}:text`, kind: 'text', x: box.x + 29, y: box.y + 12, text, font: '700 12px sans-serif', fill: '$k' });
    if (box.hasArrow) objects.push({ id: `${box.label}:arrow`, kind: 'arrow', x1: box.x + 29, y1: box.y + 24,
      x2: box.x + 29, y2: 130, color: box.color, lineWidth: 2.5 });
  }
  if (raw.searchCompare) {
    const cmp = raw.searchCompare, x = 325 + cmp.i * 62 + 29, width = Math.max(76, cmp.text.length * 9 + 22);
    objects.push({ id: 'compare:box', kind: 'rect', x: x - width / 2, y: 320, w: width, h: 30,
      fill: cmp.kind === 'match' ? '$g' : '$tooltipBg', stroke: cmp.kind === 'check' ? '$b' : '$orangeLabel', lineWidth: 2 },
      { id: 'compare:text', kind: 'text', x, y: 335, text: cmp.text, font: '700 14px sans-serif', fill: '$k' });
  }
  for (const o of objects) {
    if ((o.kind === 'rect' || o.kind === 'roundStrokeRect') && o.x !== undefined && o.y !== undefined && o.w !== undefined && o.h !== undefined) {
      scene.records.push({ id: o.id, interactive: false, shape: 'cells', x: o.x, y: o.y, w: o.w, h: o.h,
        cells: [{ offsetX: 0, w: o.w, h: o.h, fill: color(o.fill, 'transparent'),
          stroke: o.stroke ? color(o.stroke, theme.RED) : undefined, lineWidth: o.lineWidth, radius: 7 }] });
    } else if (o.kind === 'text' && o.x !== undefined && o.y !== undefined) {
      scene.records.push({ id: o.id, interactive: false, shape: 'cells', x: o.x, y: o.y, w: 0, h: 0, cells: [],
        headerLabel: { text: String(o.text ?? ''), offsetX: 0, offsetY: 0, font: o.font, color: color(o.fill, theme.TEXT_DARK), align: o.align } });
    } else if (o.kind === 'circle' && o.x !== undefined && o.y !== undefined && o.r !== undefined) {
      scene.records.push({ id: o.id, interactive: false, shape: 'circle', x: o.x, y: o.y, r: o.r, fill: color(o.fill, theme.PTR_BLUE) });
    } else if (o.kind === 'arrow' && o.x1 !== undefined && o.y1 !== undefined && o.x2 !== undefined && o.y2 !== undefined) {
      scene.connectors.push({ id: o.id, route: 'straight', x1: o.x1, y1: o.y1, x2: o.x2, y2: o.y2,
        color: color(o.color, theme.PTR_BLUE), lineWidth: o.lineWidth });
    } else if (o.kind === 'flashCircle' && o.x !== undefined && o.y !== undefined && o.r !== undefined) {
      scene.overlays.push({ id: o.id, kind: 'circleFlash', x: o.x, y: o.y, r: o.r });
    }
  }
  return scene;
}

export function compileArrayTransition(raw: ArraySnapshot, next: ArraySnapshot, t: number,
  theme: ThemePalette, hoveredRecordId: string | null): CompiledScene {
  if (raw.customObjects || next.customObjects) {
    return interpolateScenes(compileArray(raw, theme, hoveredRecordId), compileArray(next, theme, hoveredRecordId), t);
  }
  const scene = compileArrayBase(raw, theme, hoveredRecordId, next, t);
  const extra = interpolateScenes(compileArray(raw, theme, hoveredRecordId, false),
    compileArray(next, theme, hoveredRecordId, false), t);
  scene.records.push(...extra.records);
  scene.pointers.push(...extra.pointers);
  scene.connectors.push(...extra.connectors);
  scene.overlays.push(...extra.overlays);
  return scene;
}

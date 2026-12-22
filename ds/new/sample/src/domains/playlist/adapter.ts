import { type PointerTraceMeta, UNINITIALIZED } from '../../core/trace';
import { lerp } from '../../core/sceneInterpolation';
import type {
  CompileContext,
  CompiledScene,
  SceneCompiler,
  SceneConnector,
  SceneDot,
  SceneOverlay,
  ScenePointer,
  SceneRecord,
  ResolvedSnapshot,
  ThemePalette
} from '../../core/types';
import { PLAYLIST_GEOM, type PlayListResolvedLayout, type PlayListViewOptions } from './layout';
import type { PlayListState } from './model';

function refColor(theme: ThemePalette, isRed: boolean, isGreen: boolean, isDangling = false): string {
  if (isRed) return theme.RED;
  if (isGreen) return theme.GREEN;
  if (isDangling) return theme.DANGLING;
  return theme.PTR_BLUE;
}

function hasMark(arr: ReadonlyArray<string | number> | undefined, key: string | number): boolean {
  return Boolean(arr && arr.includes(key));
}

type PlayListSnapshot = ResolvedSnapshot<PlayListState, PointerTraceMeta, PlayListResolvedLayout>;
type Point = { x: number; y: number };

export function interpolatePlayListLayout(a: PlayListSnapshot, b: PlayListSnapshot, t: number): PlayListResolvedLayout {
  const A = a.resolved;
  const B = b.resolved;
  const { cell, ptrW } = PLAYLIST_GEOM;
  const nodesA = new Map(A.nodes.map(n => [n.id, n]));
  const nodesB = new Map(B.nodes.map(n => [n.id, n]));
  const interpolateTip = (
    from: Point | undefined, to: Point | undefined, start: Point, end: Point,
    startEmpty: boolean, endEmpty: boolean
  ): Point | undefined => {
    if (!from && to && startEmpty) from = start;
    else if (from && !to && endEmpty && t < 0.96) to = end;
    return from && to ? { x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t) } : undefined;
  };
  const empty = (target: number | string | null) => target == null || target === UNINITIALIZED;
  const nodeTip = (map: typeof nodesA, id: number | string | null, kind: 'prev' | 'next'): Point | undefined => {
    const node = typeof id === 'number' ? map.get(id) : undefined;
    if (!node) return undefined;
    return kind === 'prev'
      ? { x: node.x + PLAYLIST_GEOM.nodeW, y: node.y + PLAYLIST_GEOM.cell * 0.78 }
      : { x: node.x, y: node.y + PLAYLIST_GEOM.cell * 0.25 };
  };
  const nodes: PlayListResolvedLayout['nodes'] = [];
  for (const id of new Set([...nodesA.keys(), ...nodesB.keys()])) {
    const x = nodesA.get(id);
    const y = nodesB.get(id);
    if (x && y) {
      const prev = interpolateTip(nodeTip(nodesA, x.prev, 'prev'), nodeTip(nodesB, y.prev, 'prev'),
        { x: x.x + cell / 2, y: x.y + cell / 2 }, { x: y.x + cell / 2, y: y.y + cell / 2 },
        empty(x.prev), y.prev === null);
      const next = interpolateTip(nodeTip(nodesA, x.next, 'next'), nodeTip(nodesB, y.next, 'next'),
        { x: x.x + 3.5 * cell, y: x.y + cell / 2 }, { x: y.x + 3.5 * cell, y: y.y + cell / 2 },
        empty(x.next), y.next === null);
      nodes.push({
        ...y, x: lerp(x.x, y.x, t), y: lerp(x.y, y.y, t), alpha: 1,
        prevTipX: prev?.x, prevTipY: prev?.y, nextTipX: next?.x, nextTipY: next?.y
      });
    } else if (y) nodes.push({ ...y, alpha: Math.min(1, t * 1.6) });
    else if (x && t < 0.85) nodes.push({ ...x, alpha: Math.max(0, 1 - t * 1.15) });
  }
  const ptrsA = new Map(A.ptrs.map(p => [p.label, p]));
  const ptrsB = new Map(B.ptrs.map(p => [p.label, p]));
  const ptrTip = (layout: PlayListResolvedLayout, target: number | string | null): Point | undefined =>
    typeof target === 'number' ? layout.nodes.find(n => n.id === target) || layout.ghost[target] : undefined;
  const ptrs: PlayListResolvedLayout['ptrs'] = [];
  for (const label of new Set([...ptrsA.keys(), ...ptrsB.keys()])) {
    const x = ptrsA.get(label);
    const y = ptrsB.get(label);
    if (x && y) {
      const tip = interpolateTip(ptrTip(A, x.target), ptrTip(B, y.target),
        { x: x.x + ptrW / 2, y: x.y + cell / 2 }, { x: y.x + ptrW / 2, y: y.y + cell / 2 },
        empty(x.target), empty(y.target));
      ptrs.push({ ...y, x: lerp(x.x, y.x, t), y: lerp(x.y, y.y, t), alpha: 1, tipX: tip?.x, tipY: tip?.y });
    } else if (y) ptrs.push({ ...y, alpha: Math.min(1, t * 1.6) });
    else if (x && t < 0.85) ptrs.push({ ...x, alpha: Math.max(0, 1 - t * 1.4) });
  }
  const structTip = (snapshot: PlayListSnapshot, field: 'first' | 'playing'): Point | undefined => {
    const id = snapshot.meta[field];
    if (id == null) return undefined;
    const layout = snapshot.resolved;
    const target = layout.nodes.find(n => n.id === id) ||
      (field === 'first' ? layout.firstAnchor : layout.playingAnchor) || layout.ghost[id];
    return target && { x: target.x, y: target.y + (field === 'first' ? cell / 2 : cell) };
  };
  const firstOrigin = { x: PLAYLIST_GEOM.structX + 29, y: PLAYLIST_GEOM.structY + cell / 2 };
  const playingOrigin = { x: firstOrigin.x, y: firstOrigin.y + PLAYLIST_GEOM.cell + 10 };
  return {
    ...B, nodes, ptrs,
    firstTip: interpolateTip(structTip(a, 'first'), structTip(b, 'first'), firstOrigin, firstOrigin,
      a.meta.first == null, b.meta.first == null),
    playingTip: interpolateTip(structTip(a, 'playing'), structTip(b, 'playing'), playingOrigin, playingOrigin,
      a.meta.playing == null, b.meta.playing == null)
  };
}

export const PlayListSceneCompiler: SceneCompiler<
  PlayListState,
  PointerTraceMeta,
  PlayListViewOptions,
  PlayListResolvedLayout
> = {
  handlesInterpolation: true,

  compile(ctx: CompileContext<PlayListState, PointerTraceMeta, PlayListViewOptions, PlayListResolvedLayout>): CompiledScene {
    const { snapA, snapB, t, theme, hoveredRecordId } = ctx;
    const records: SceneRecord[] = [];
    const pointers: ScenePointer[] = [];
    const connectors: SceneConnector[] = [];
    const dots: SceneDot[] = [];
    const overlays: SceneOverlay[] = [];

    const x = PLAYLIST_GEOM.structX;
    const y = PLAYLIST_GEOM.structY;
    const h = PLAYLIST_GEOM.cell;
    const playingY = y + h + 10;

    const meta = snapB?.meta ?? snapA?.meta;
    const resolved = snapA && snapB ? interpolatePlayListLayout(snapA, snapB, t) : snapA?.resolved;

    // 1. PlayList header & struct fields
    records.push({
      id: 'struct:header',
      x: x - 125,
      y: y - 110,
      w: 58,
      h,
      shape: 'cells',
      alpha: 1,
      interactive: false,
      leftLabel: {
        text: 'p_playList',
        offsetX: -20,
        offsetY: 45,
        font: '26px "IBM Plex Mono", monospace'
      },
      cells: [
        {
          offsetX: 0,
          w: 58,
          fill: theme.LIST_BG,
          dotColor: theme.LIST_ARROW,
          dotR: 7.5
        }
      ]
    });

    connectors.push({
      id: 'struct:header->box',
      route: 'straight',
      x1: x - 96,
      y1: y - 82,
      x2: x,
      y2: y + 8,
      color: theme.LIST_ARROW,
      dashed: false,
      alpha: 1
    });

    const firstCol = refColor(
      theme,
      hasMark(meta?.redStruct, 'first'),
      hasMark(meta?.greenStruct, 'first'),
      Boolean(meta?.firstDangling)
    );
    const playingCol = refColor(
      theme,
      hasMark(meta?.redStruct, 'playing'),
      hasMark(meta?.greenStruct, 'playing'),
      Boolean(meta?.playingDangling)
    );

    records.push({
      id: 'struct:first',
      x,
      y,
      w: 58,
      h,
      shape: 'cells',
      alpha: 1,
      interactive: false,
      leftLabel: {
        text: 'p_first',
        offsetX: -15,
        offsetY: h / 2,
        font: '25px "IBM Plex Mono", monospace'
      },
      cells: [{ offsetX: 0, w: 58, fill: theme.NODE_PTR_BG }]
    });

    records.push({
      id: 'struct:playing',
      x,
      y: playingY,
      w: 58,
      h,
      shape: 'cells',
      alpha: 1,
      interactive: false,
      leftLabel: {
        text: 'p_playing',
        offsetX: -15,
        offsetY: h / 2,
        font: '25px "IBM Plex Mono", monospace'
      },
      cells: [{ offsetX: 0, w: 58, fill: theme.NODE_PTR_BG }]
    });

    dots.push(
      { x: x + 29, y: y + h / 2, r: 7.5, color: firstCol, alpha: 1 },
      { x: x + 29, y: playingY + h / 2, r: 7.5, color: playingCol, alpha: 1 }
    );

    if (!meta || !resolved) {
      return { records, pointers, connectors, dots, overlays };
    }

    const nodeMap = new Map(resolved.nodes.map(n => [n.id, n]));
    const findName = (id: number | string | null) => {
      if (id == null || id === UNINITIALIZED) return 'NULL';
      return typeof id === 'number' ? nodeMap.get(id)?.name ?? 'NULL' : 'NULL';
    };

    for (const n of resolved.nodes) {
      const prevCol = refColor(theme, hasMark(meta.redPrev, n.id), hasMark(meta.greenPrev, n.id));
      const nextCol = refColor(theme, hasMark(meta.redNext, n.id), hasMark(meta.greenNext, n.id));
      const recId = `node:${n.id}`;
      const hasName = n.name !== UNINITIALIZED;
      const nameStr = hasName ? String(n.name) : '';
      const fs = nameStr.length > 18 ? 13 : nameStr.length > 13 ? 16 : 20;
      const hideNameForSwap = resolved.swapMove && resolved.swapMove.ids.includes(n.id);

      records.push({
        id: recId,
        entityId: n.id,
        payload: n,
        x: n.x,
        y: n.y,
        w: PLAYLIST_GEOM.nodeW,
        h: PLAYLIST_GEOM.cell,
        shape: 'cells',
        alpha: n.alpha ?? 1,
        interactive: true,
        ringColor: hoveredRecordId === recId ? theme.RING_FOCUS : null,
        tooltip: hasName
          ? {
              text: `"${n.name}" | p_prev -> ${findName(n.prev)} | p_next -> ${findName(n.next)}`,
              color: theme.PTR_BLUE,
              anchorY: n.y - 16
            }
          : null,
        cells: [
          {
            offsetX: 0,
            w: PLAYLIST_GEOM.cell,
            fill: theme.NODE_PTR_BG,
            topLabel: 'p_prev'
          },
          {
            offsetX: PLAYLIST_GEOM.cell + 2,
            w: 2 * PLAYLIST_GEOM.cell - 4,
            fill: theme.SONG_BG,
            text: hasName && !hideNameForSwap ? nameStr : '',
            font: `700 ${fs}px "Plus Jakarta Sans", sans-serif`,
            textColor: theme.SONG_TEXT
          },
          {
            offsetX: 3 * PLAYLIST_GEOM.cell,
            w: PLAYLIST_GEOM.cell,
            fill: theme.NODE_PTR_BG,
            topLabel: 'p_next'
          }
        ]
      });

      if (n.prev !== UNINITIALIZED) {
        dots.push({
          x: n.x + PLAYLIST_GEOM.cell / 2,
          y: n.y + PLAYLIST_GEOM.cell / 2,
          r: 7.5,
          color: prevCol,
          alpha: n.alpha ?? 1
        });
      }
      if (n.next !== UNINITIALIZED) {
        dots.push({
          x: n.x + 3 * PLAYLIST_GEOM.cell + PLAYLIST_GEOM.cell / 2,
          y: n.y + PLAYLIST_GEOM.cell / 2,
          r: 7.5,
          color: nextCol,
          alpha: n.alpha ?? 1
        });
      }

      const prevNode = typeof n.prev === 'number' ? nodeMap.get(n.prev) : null;
      if (prevNode || n.prevTipX !== undefined) {
        connectors.push({
          id: `node:${n.id}:prev`,
          route: n.bypassPrev ? 'routed' : 'straight',
          below: n.bypassPrevBelow !== false,
          x1: n.x + PLAYLIST_GEOM.cell / 2,
          y1: n.y + PLAYLIST_GEOM.cell / 2,
          x2: n.prevTipX ?? prevNode!.x + PLAYLIST_GEOM.nodeW,
          y2: n.prevTipY ?? (n.bypassPrev ? prevNode!.y + PLAYLIST_GEOM.cell : prevNode!.y + PLAYLIST_GEOM.cell * 0.78),
          color: prevCol,
          dashed: false,
          alpha: n.alpha ?? 1
        });
      }

      const nextNode = typeof n.next === 'number' ? nodeMap.get(n.next) : null;
      if (nextNode || n.nextTipX !== undefined) {
        connectors.push({
          id: `node:${n.id}:next`,
          route: n.bypassNext ? 'routed' : 'straight',
          below: !n.bypassNextAbove,
          x1: n.x + 3 * PLAYLIST_GEOM.cell + PLAYLIST_GEOM.cell / 2,
          y1: n.y + PLAYLIST_GEOM.cell / 2,
          x2: n.nextTipX ?? nextNode!.x,
          y2: n.nextTipY ?? (n.bypassNext ? nextNode!.y : nextNode!.y + PLAYLIST_GEOM.cell * 0.25),
          color: nextCol,
          dashed: false,
          alpha: n.alpha ?? 1
        });
      }
    }

    const sx = PLAYLIST_GEOM.structX + 29;
    const firstY = PLAYLIST_GEOM.structY + 28;
    const playArrowY = PLAYLIST_GEOM.structY + PLAYLIST_GEOM.cell + 10 + 28;

    if (meta.first != null || resolved.firstTip) {
      const fn = meta.first != null ? nodeMap.get(meta.first) : undefined;
      const fa = resolved.firstAnchor || (meta.first != null ? resolved.ghost[meta.first] : undefined);
      const tgt = fn || fa;
      if (tgt || resolved.firstTip) {
        connectors.push({
          id: 'struct:first',
          route: meta.firstBypass ? 'routed' : 'straight',
          below: false,
          x1: sx,
          y1: firstY,
          x2: resolved.firstTip?.x ?? tgt!.x,
          y2: resolved.firstTip?.y ?? (meta.firstBypass ? tgt!.y : tgt!.y + PLAYLIST_GEOM.cell / 2),
          color: firstCol,
          dashed: Boolean(meta.firstDangling),
          alpha: 1
        });
      }
    }

    if (meta.playing != null || resolved.playingTip) {
      const pn = meta.playing != null ? nodeMap.get(meta.playing) : undefined;
      const pa = resolved.playingAnchor || (meta.playing != null ? resolved.ghost[meta.playing] : undefined);
      const tgt = pn || pa;
      if (tgt || resolved.playingTip) {
        connectors.push({
          id: 'struct:playing',
          route: 'playing',
          x1: sx,
          y1: playArrowY,
          x2: resolved.playingTip?.x ?? tgt!.x,
          y2: resolved.playingTip?.y ?? tgt!.y + PLAYLIST_GEOM.cell,
          color: playingCol,
          dashed: Boolean(meta.playingDangling),
          alpha: 1
        });
      }
    }

    for (const p of resolved.ptrs) {
      const isUninit = p.target === UNINITIALIZED;
      const targetId = typeof p.target === 'number' ? p.target : null;
      const targetNode = !isUninit && targetId !== null ? nodeMap.get(targetId) : null;
      const ghostNode = !isUninit && targetId !== null ? resolved.ghost[targetId] : null;
      const isDangling = !isUninit && targetId !== null && !targetNode && Boolean(ghostNode);
      const col = refColor(theme, hasMark(meta.redPtrs, p.label), hasMark(meta.greenPtrs, p.label), isDangling);

      pointers.push({
        id: `ptr:${p.label}`,
        label: p.label,
        labelPosition: 'top',
        x: p.x,
        y: p.y,
        w: PLAYLIST_GEOM.ptrW,
        h: PLAYLIST_GEOM.cell,
        fill: theme.NODE_PTR_BG,
        showDot: false,
        alpha: p.alpha ?? 1
      });

      if (!isUninit) {
        dots.push({
          x: p.x + PLAYLIST_GEOM.ptrW / 2,
          y: p.y + PLAYLIST_GEOM.cell / 2,
          r: 7.5,
          color: col,
          alpha: p.alpha ?? 1
        });
      }

      const tgt = targetNode || ghostNode;
      if (!isUninit && (tgt || p.tipX !== undefined)) {
        connectors.push({
          id: `ptr:${p.label}`,
          route: 'straight',
          x1: p.x + 31,
          y1: p.y + 28,
          x2: p.tipX ?? tgt!.x,
          y2: p.tipY ?? tgt!.y,
          color: col,
          dashed: isDangling,
          alpha: p.alpha ?? 1
        });
      }
    }

    // Overlays
    if (meta.flashStruct === 'first') {
      overlays.push({
        id: 'flash:struct:first',
        kind: 'circleFlash',
        x: PLAYLIST_GEOM.structX + 29,
        y: PLAYLIST_GEOM.structY + 28,
        r: 29
      });
    }
    if (meta.flashStruct === 'playing') {
      overlays.push({
        id: 'flash:struct:playing',
        kind: 'circleFlash',
        x: PLAYLIST_GEOM.structX + 29,
        y: PLAYLIST_GEOM.structY + PLAYLIST_GEOM.cell + 10 + 28,
        r: 29
      });
    }

    for (const n of resolved.nodes) {
      if (meta.flashNode === n.id) {
        overlays.push({
          id: `flash:node:${n.id}`,
          kind: 'boxFlash',
          x: n.x - 8,
          y: n.y - 8,
          w: PLAYLIST_GEOM.nodeW + 16,
          h: PLAYLIST_GEOM.cell + 16
        });
      }
      if (meta.flashPrev === n.id) {
        overlays.push({
          id: `flash:prev:${n.id}`,
          kind: 'circleFlash',
          x: n.x + PLAYLIST_GEOM.cell / 2,
          y: n.y + 28,
          r: 29
        });
      }
      if (meta.flashNext === n.id) {
        overlays.push({
          id: `flash:next:${n.id}`,
          kind: 'circleFlash',
          x: n.x + 3 * PLAYLIST_GEOM.cell + 28,
          y: n.y + 28,
          r: 29
        });
      }
      if (meta.flashName === n.id) {
        overlays.push({
          id: `flash:name:${n.id}`,
          kind: 'circleFlash',
          x: n.x + 2 * PLAYLIST_GEOM.cell,
          y: n.y + 28,
          r: 29
        });
      }
      if (meta.flashNameBox === n.id || (meta.flashNameBoxes || []).includes(n.id)) {
        overlays.push({
          id: `flash:namebox:${n.id}`,
          kind: 'boxFlash',
          x: n.x + PLAYLIST_GEOM.cell + 2,
          y: n.y - 5,
          w: 2 * PLAYLIST_GEOM.cell - 4,
          h: PLAYLIST_GEOM.cell + 10
        });
      }
      if (meta.crossNode === n.id) {
        overlays.push({
          id: `cross:node:${n.id}`,
          kind: 'cross',
          x: n.x,
          y: n.y,
          w: PLAYLIST_GEOM.nodeW,
          h: PLAYLIST_GEOM.cell
        });
      }
    }

    for (const p of resolved.ptrs) {
      if ((meta.flashPtrs || []).includes(p.label)) {
        overlays.push({
          id: `flash:ptr:${p.label}`,
          kind: 'circleFlash',
          x: p.x + 31,
          y: p.y + 28,
          r: 29
        });
      }
      if ((meta.crossPtrs || []).includes(p.label)) {
        overlays.push({
          id: `cross:ptr:${p.label}`,
          kind: 'cross',
          x: p.x,
          y: p.y,
          w: PLAYLIST_GEOM.ptrW,
          h: PLAYLIST_GEOM.cell
        });
      }
    }

    if (resolved.swapMove) {
      const m = resolved.swapMove;
      const fs1 = m.a.length > 18 ? 14 : m.a.length > 13 ? 17 : 20;
      const fs2 = m.b.length > 18 ? 14 : m.b.length > 13 ? 17 : 20;
      overlays.push(
        {
          id: 'swap:a',
          kind: 'floatingText',
          x1: m.x1,
          y1: m.y,
          x2: m.x2,
          y2: m.y,
          text: m.a,
          font: `700 ${fs1}px "Plus Jakarta Sans", sans-serif`,
          color: theme.SONG_TEXT,
          progress: snapB ? t : 1
        },
        {
          id: 'swap:b',
          kind: 'floatingText',
          x1: m.x2,
          y1: m.y,
          x2: m.x1,
          y2: m.y,
          text: m.b,
          font: `700 ${fs2}px "Plus Jakarta Sans", sans-serif`,
          color: theme.SONG_TEXT,
          progress: snapB ? t : 1
        }
      );
    }

    return {
      records,
      pointers,
      connectors,
      dots,
      overlays,
      bounds: resolved.bounds
    };
  }
};

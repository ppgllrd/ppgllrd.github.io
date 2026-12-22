import type {
  CompileContext,
  CompiledScene,
  RecordBadge,
  RecordCell,
  ResolvedSnapshot,
  SceneCompiler,
  SceneConnector,
  SceneDot,
  SceneGuide,
  SceneOverlay,
  ScenePointer,
  SceneRecord,
  SceneTooltip,
  ThemePalette
} from '../../core/types';
import {
  AVL_METRICS,
  type AVLNodeLayoutPos,
  type AVLResolvedLayout,
  type AVLViewOptions,
  getFloatingPos,
  getDictionaryPairWidths,
  getValBoxWidth,
  halfH,
  halfW,
  levelHeight,
  topOffset
} from './layout';
import type { AVLHighlightKey, AVLNode, AVLTraceMeta } from './model';

interface IndexedNode {
  node: AVLNode;
  x: number;
  y: number;
  pId: number | null;
  pX?: number;
  pY?: number;
  side: 'L' | 'R' | null;
}

export interface FlattenedAVLNode {
  id: number;
  x: number;
  y: number;
  value: number;
  entryValue?: string;
  colorKey: AVLHighlightKey;
  scale: number;
  alpha: number;
  edgeAlpha?: number;
  parentId: number | null;
  parentX?: number;
  parentY?: number;
  side: 'L' | 'R' | null;
  hasLeft: boolean;
  hasRight: boolean;
  depth: number;
  height: number;
  bf: number;
  size: number;
}

function indexTree(root: AVLNode | null, layout: Map<number, AVLNodeLayoutPos>): Map<number, IndexedNode> {
  const map = new Map<number, IndexedNode>();
  const walk = (node: AVLNode | null, parent: AVLNode | null, side: 'L' | 'R' | null) => {
    if (!node) return;
    const pos = layout.get(node.id)!;
    const pPos = parent ? layout.get(parent.id) : null;
    map.set(node.id, {
      node,
      x: pos.x,
      y: pos.y,
      pId: parent ? parent.id : null,
      pX: pPos ? pPos.x : undefined,
      pY: pPos ? pPos.y : undefined,
      side
    });
    walk(node.left, node, 'L');
    walk(node.right, node, 'R');
  };
  walk(root, null, null);
  return map;
}

function flattenNodes(snap: ResolvedSnapshot<AVLNode | null, AVLTraceMeta, AVLResolvedLayout>): FlattenedAVLNode[] {
  const res: FlattenedAVLNode[] = [];
  const { layout, metrics } = snap.resolved;
  const trav = (n: AVLNode | null, p: AVLNode | null, pPos: AVLNodeLayoutPos | null, side: 'L' | 'R' | null) => {
    if (!n) return;
    const pos = layout.get(n.id)!;
    const m = metrics.get(n.id) || { depth: 0, height: 1, bf: 0, size: 1 };
    res.push({
      id: n.id,
      x: pos.x,
      y: pos.y,
      value: n.value,
      entryValue: n.entryValue,
      colorKey: snap.meta.highlights.get(n.id) || 'DEFAULT',
      scale: 1,
      alpha: 1,
      parentId: p ? p.id : null,
      parentX: pPos ? pPos.x : undefined,
      parentY: pPos ? pPos.y : undefined,
      side,
      hasLeft: Boolean(n.left),
      hasRight: Boolean(n.right),
      depth: m.depth,
      height: m.height,
      bf: m.bf,
      size: m.size
    });
    trav(n.left, n, pos, 'L');
    trav(n.right, n, pos, 'R');
  };
  trav(snap.state, null, null, null);
  return res;
}

function interpolateNodes(
  snapA: ResolvedSnapshot<AVLNode | null, AVLTraceMeta, AVLResolvedLayout>,
  snapB: ResolvedSnapshot<AVLNode | null, AVLTraceMeta, AVLResolvedLayout>,
  t: number,
  structView: boolean,
  bst: boolean,
  dictionary: boolean
): FlattenedAVLNode[] {
  const mapA = indexTree(snapA.state, snapA.resolved.layout);
  const mapB = indexTree(snapB.state, snapB.resolved.layout);
  const result: FlattenedAVLNode[] = [];
  const allIds = new Set([...mapA.keys(), ...mapB.keys()]);

  allIds.forEach(id => {
    const dA = mapA.get(id);
    const dB = mapB.get(id);

    if (dA && dB) {
      const x = dA.x + (dB.x - dA.x) * t;
      const y = dA.y + (dB.y - dA.y) * t;
      const refSnap = t > 0.5 ? snapB : snapA;
      const refNode = t > 0.5 ? dB.node : dA.node;
      const refMetrics = refSnap.resolved.metrics.get(id) || { depth: 0, height: 1, bf: 0, size: 1 };
      const colorKey = refSnap.meta.highlights.get(id) || 'DEFAULT';

      let pX: number | undefined;
      let pY: number | undefined;
      if (dA.pId === dB.pId && dA.pId !== null) {
        const pdA = mapA.get(dA.pId);
        const pdB = mapB.get(dA.pId);
        if (pdA && pdB) {
          pX = pdA.x + (pdB.x - pdA.x) * t;
          pY = pdA.y + (pdB.y - pdA.y) * t;
        }
      } else if (dB.pId !== null) {
        const pdB = mapB.get(dB.pId);
        if (pdB) {
          pX = pdB.x;
          pY = pdB.y;
        }
      }

      result.push({
        id,
        x,
        y,
        value: refNode.value,
        entryValue: refNode.entryValue,
        colorKey,
        scale: 1,
        alpha: 1,
        parentId: dB.pId,
        parentX: pX,
        parentY: pY,
        side: dB.side,
        hasLeft: Boolean(refNode.left),
        hasRight: Boolean(refNode.right),
        depth: refMetrics.depth,
        height: refMetrics.height,
        bf: refMetrics.bf,
        size: refMetrics.size
      });
    } else if (dB && !dA) {
      let startX = dB.x;
      let startY = dB.y;
      let startScale = 0.25;
      let fromFloating = false;

      const floatA = snapA.meta.floating;
      if (
        floatA &&
        !floatA.pillOnly &&
        floatA.val === dB.node.value &&
        (floatA.isNullTarget || floatA.targetId === dB.pId)
      ) {
        const fPos = getFloatingPos(snapA.resolved, floatA, structView, bst, dictionary);
        if (fPos) {
          startX = fPos.x;
          startY = fPos.y;
          startScale = 0.86;
          fromFloating = true;
        }
      } else if (dB.pId !== null) {
        const parentInA = mapA.get(dB.pId);
        if (parentInA) {
          startX = parentInA.x;
          startY = parentInA.y;
        }
      }

      const x = startX + (dB.x - startX) * t;
      const y = startY + (dB.y - startY) * t;
      const mB = snapB.resolved.metrics.get(id) || { depth: 0, height: 1, bf: 0, size: 1 };
      const colorKey = snapB.meta.highlights.get(id) || 'DEFAULT';

      let pX: number | undefined;
      let pY: number | undefined;
      if (dB.pId !== null) {
        const pdB = mapB.get(dB.pId);
        const pdA = mapA.get(dB.pId);
        if (pdA && pdB) {
          pX = pdA.x + (pdB.x - pdA.x) * t;
          pY = pdA.y + (pdB.y - pdA.y) * t;
        } else if (pdB) {
          pX = pdB.x;
          pY = pdB.y;
        }
      }

      result.push({
        id,
        x,
        y,
        value: dB.node.value,
        entryValue: dB.node.entryValue,
        colorKey,
        scale: startScale + (1 - startScale) * t,
        alpha: fromFloating ? 1 : Math.min(1, t * 1.3),
        edgeAlpha: fromFloating ? t : Math.min(1, t * 1.3),
        parentId: dB.pId,
        parentX: pX,
        parentY: pY,
        side: dB.side,
        hasLeft: Boolean(dB.node.left),
        hasRight: Boolean(dB.node.right),
        depth: mB.depth,
        height: mB.height,
        bf: mB.bf,
        size: mB.size
      });
    } else if (dA && !dB) {
      const mA = snapA.resolved.metrics.get(id) || { depth: 0, height: 1, bf: 0, size: 1 };
      result.push({
        id,
        x: dA.x,
        y: dA.y,
        value: dA.node.value,
        entryValue: dA.node.entryValue,
        colorKey: 'DELETE',
        scale: Math.max(0, 1 - t * 0.85),
        alpha: Math.max(0, 1 - t),
        parentId: dA.pId,
        parentX: dA.pX,
        parentY: dA.pY,
        side: dA.side,
        hasLeft: Boolean(dA.node.left),
        hasRight: Boolean(dA.node.right),
        depth: mA.depth,
        height: mA.height,
        bf: mA.bf,
        size: mA.size
      });
    }
  });

  return result;
}

function buildPathEdgeSet(pathIds: number[] | undefined): Set<string> {
  const edgeSet = new Set<string>();
  if (!pathIds || pathIds.length < 2) return edgeSet;
  for (let i = 0; i < pathIds.length - 1; i++) {
    edgeSet.add(`${pathIds[i]}->${pathIds[i + 1]}`);
  }
  return edgeSet;
}

function buildTooltip(node: FlattenedAVLNode, theme: ThemePalette, hh: number, bst: boolean, dictionary: boolean): SceneTooltip {
  const bf = node.bf;
  let bfText = 'Balanced (0)';
  let color = theme.BF_BALANCED;

  if (bf > 1) {
    bfText = `Left Heavy (+${bf}) - Unbalanced`;
    color = theme.BF_UNBALANCED;
  } else if (bf === 1) {
    bfText = 'Left Heavy (+1)';
    color = theme.BF_TILT;
  } else if (bf < -1) {
    bfText = `Right Heavy (${bf}) - Unbalanced`;
    color = theme.BF_UNBALANCED;
  } else if (bf === -1) {
    bfText = 'Right Heavy (-1)';
    color = theme.BF_TILT;
  }

  return {
    text: bst ? `Depth: ${node.depth} | Height: ${node.height} | Subtree: ${node.size}`
      : `${dictionary ? `${node.value}: "${node.entryValue ?? ''}" | ` : ''}${bfText} | H: ${node.height} | D: ${node.depth} | Subtree: ${node.size}`,
    color: bst ? theme.EDGE : color,
    anchorY: node.y - hh
  };
}

function compileCircleRecord(
  n: FlattenedAVLNode,
  theme: ThemePalette,
  showBalanceFactor: boolean,
  isHovered: boolean,
  alpha: number,
  bst: boolean,
  dictionary: boolean
): SceneRecord {
  const r = dictionary ? 30 : AVL_METRICS.nodeRadius;
  const fill = theme[n.colorKey] || theme.DEFAULT;
  let textColor = '#FFFFFF';
  if (n.colorKey === 'DEFAULT') textColor = theme.TEXT;
  else if (n.colorKey === 'CHECK') textColor = theme.CHECK_TEXT;
  else if (n.colorKey === 'CHILD') textColor = theme.CHILD_TEXT;
  else if (n.colorKey === 'FOUND') textColor = theme.FOUND_TEXT;

  const str = String(n.value);
  const fontSize = str.length <= 2 ? 21 : str.length === 3 ? 17 : str.length === 4 ? 14 : 11;

  const badges: RecordBadge[] = !bst || showBalanceFactor ? [
    {
      x: r * 0.72,
      y: -r * 0.72,
      r: 10,
      fill: theme.BADGE_BG,
      stroke: theme.EDGE,
      lineWidth: 1.2,
      text: String(n.height),
      textColor: theme.EDGE,
      font: '700 10px "Plus Jakarta Sans", sans-serif'
    }
  ] : [];

  if (bst && showBalanceFactor) {
    badges.push({
      x: -r * 0.72, y: -r * 0.72, r: 10, fill: theme.BADGE_BG,
      stroke: theme.BADGE_DEPTH, lineWidth: 1.2, text: String(n.depth),
      textColor: theme.BADGE_DEPTH, font: '700 10px "Plus Jakarta Sans", sans-serif'
    });
  } else if (showBalanceFactor) {
    const bfColor =
      Math.abs(n.bf) > 1 ? theme.BF_UNBALANCED : n.bf === 0 ? theme.BF_BALANCED : theme.BF_TILT;
    badges.push({
      x: -r * 0.72,
      y: -r * 0.72,
      r: 10,
      fill: theme.BADGE_BG,
      stroke: bfColor,
      lineWidth: 1.3,
      text: n.bf > 0 ? `+${n.bf}` : `${n.bf}`,
      textColor: bfColor,
      font: '700 9.5px "Plus Jakarta Sans", sans-serif'
    });
  }

  const entryValue = n.entryValue ?? '';
  const shownValue = entryValue.length > 6 ? entryValue.slice(0, 5) + '…' : entryValue;
  const dictText = n.colorKey === 'DEFAULT' ? theme.DICT_KEY_TEXT : textColor;
  const dictValueText = n.colorKey === 'DEFAULT' ? theme.DICT_SUBTEXT : textColor;
  const divider = n.colorKey === 'DEFAULT' ? theme.DICT_DIVIDER
    : n.colorKey === 'CHECK' ? 'rgba(42,8,69,0.25)'
      : n.colorKey === 'CHILD' ? 'rgba(31,35,40,0.25)' : 'rgba(255,255,255,0.35)';

  return {
    id: `node:${n.id}`,
    entityId: n.id,
    payload: n,
    interactive: true,
    shape: 'circle',
    x: n.x,
    y: n.y,
    r,
    scale: n.scale,
    alpha,
    fill,
    stroke: fill,
    lineWidth: 2.2,
    ringColor: isHovered ? theme.RING_FOCUS : null,
    text: dictionary ? undefined : str,
    textColor,
    font: `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`,
    textLines: dictionary ? [
      { text: str, y: -9, color: dictText, font: `700 ${str.length <= 2 ? 15.5 : str.length === 3 ? 13.5 : 11.5}px "Plus Jakarta Sans", sans-serif` },
      { text: shownValue, y: 12, color: dictValueText, font: `600 ${shownValue.length <= 3 ? 12 : shownValue.length <= 5 ? 10.5 : 9.5}px "Plus Jakarta Sans", sans-serif` }
    ] : undefined,
    separator: dictionary ? { x1: -r * 0.65, x2: r * 0.65, y: 1.5, color: divider } : undefined,
    badges,
    hitBoxes: [{ shape: 'circle', offsetX: 0, offsetY: 0, r }],
    tooltip: buildTooltip(n, theme, r, bst, dictionary)
  };
}

function compileStructRecord(
  n: FlattenedAVLNode,
  theme: ThemePalette,
  showBalanceFactor: boolean,
  showNulls: boolean,
  activeNull: AVLTraceMeta['activeNull'],
  isHovered: boolean,
  alpha: number,
  connectors: SceneConnector[],
  dots: SceneDot[],
  overlays: SceneOverlay[],
  bst: boolean,
  dictionary: boolean
): SceneRecord {
  const w = bst ? 57 : dictionary ? 86.5 : AVL_METRICS.structW;
  const h = AVL_METRICS.structH;
  const hw = w / 2;
  const hh = h / 2;
  const ptrW = AVL_METRICS.structPtrW;
  const hW = dictionary ? 28 : AVL_METRICS.structHeightW;
  const gap = AVL_METRICS.structCellGap;

  const pairWidths = dictionary ? getDictionaryPairWidths(n.value, n.entryValue ?? '') : null;
  const valW = pairWidths ? pairWidths.key + gap + pairWidths.value : getValBoxWidth(n.value);
  const valH = AVL_METRICS.structValH;
  const valLeft = -hw - (dictionary ? 20 : AVL_METRICS.structValGap) - valW;
  const valTop = -hh;

  const xElem = -hw;
  const xHeight = xElem + ptrW + gap;
  const xLeft = bst ? xHeight : xHeight + hW + gap;
  const xRight = xLeft + ptrW + gap;

  const isHighlighted = n.colorKey !== 'DEFAULT';
  let valFill = theme.STRUCT_VAL_BG;
  let valTextCol = theme.STRUCT_VAL_TEXT;
  if (isHighlighted) {
    valFill = theme[n.colorKey] || theme.DEFAULT;
    if (n.colorKey === 'CHECK') valTextCol = theme.CHECK_TEXT;
    else if (n.colorKey === 'CHILD') valTextCol = theme.CHILD_TEXT;
    else if (n.colorKey === 'FOUND') valTextCol = theme.FOUND_TEXT;
    else valTextCol = '#FFFFFF';
  }

  const str = String(n.value);
  const valFontSize = str.length <= 2 ? 20 : str.length === 3 ? 16 : str.length === 4 ? 13 : 11;

  // Note: coordinates inside SceneRecord shape:'cells' are relative to rec.x, rec.y (top-left of strip is (-hw, -hh))
  const shownValue = (n.entryValue ?? '').length > 8 ? (n.entryValue ?? '').slice(0, 7) + '…' : n.entryValue ?? '';
  const cells: RecordCell[] = [
    ...(dictionary && pairWidths ? [{
      offsetX: valLeft + hw, offsetY: valTop + hh, w: pairWidths.key, h: valH, radius: 4,
      fill: isHighlighted ? valFill : theme.DICT_KEY_BG, text: str, textOffsetY: 3,
      textColor: isHighlighted ? valTextCol : theme.DICT_KEY_TEXT,
      font: `700 ${str.length <= 2 ? 17 : str.length === 3 ? 14 : 12}px "Plus Jakarta Sans", sans-serif`,
      fieldLabel: { text: 'key', color: isHighlighted ? valTextCol : theme.DICT_FIELD_TAG }
    }, {
      offsetX: valLeft + hw + pairWidths.key + gap, offsetY: valTop + hh, w: pairWidths.value, h: valH, radius: 4,
      fill: isHighlighted ? valFill : theme.DICT_VAL_BG, text: shownValue, textOffsetY: 3,
      textColor: isHighlighted ? valTextCol : theme.DICT_VAL_TEXT,
      font: `600 ${shownValue.length <= 3 ? 14 : shownValue.length <= 5 ? 12.5 : 11}px "Plus Jakarta Sans", sans-serif`,
      fieldLabel: { text: 'value', color: isHighlighted ? valTextCol : theme.DICT_FIELD_TAG }
    }] : [{
      offsetX: valLeft + hw,
      offsetY: valTop + hh,
      w: valW,
      h: valH,
      fill: valFill,
      radius: 4,
      text: str,
      textColor: valTextCol,
      font: `600 ${valFontSize}px "Plus Jakarta Sans", sans-serif`
    }]),
    {
      offsetX: xElem + hw,
      offsetY: 0,
      w: ptrW,
      h,
      radius: 4,
      fill: theme.STRUCT_ELEM_PTR_BG
    },
    ...(!bst ? [{
      offsetX: xHeight + hw,
      offsetY: 0,
      w: hW,
      h,
      radius: 4,
      fill: theme.STRUCT_HEIGHT_BG,
      text: String(n.height),
      textColor: theme.STRUCT_HEIGHT_TEXT,
      font: '600 18px "Plus Jakarta Sans", sans-serif'
    }] : []),
    {
      offsetX: xLeft + hw,
      offsetY: 0,
      w: ptrW,
      h,
      radius: 4,
      fill: theme.STRUCT_PTR_BG
    },
    {
      offsetX: xRight + hw,
      offsetY: 0,
      w: ptrW,
      h,
      radius: 4,
      fill: theme.STRUCT_PTR_BG
    }
  ];

  const sc = n.scale ?? 1;
  if (sc > 0.02 && alpha > 0.02) {
    const dotWorldX = n.x + (xElem + ptrW / 2) * sc;
    const dotWorldY = n.y;
    const tipWorldX = n.x + (valLeft + valW + 2) * sc;

    connectors.push({
      id: `struct:elem:${n.id}`,
      route: 'straight',
      x1: dotWorldX,
      y1: dotWorldY,
      x2: tipWorldX,
      y2: dotWorldY,
      color: theme.STRUCT_ARROW,
      alpha,
      lineWidth: 2.2 * sc,
      head: 10 * sc
    });
    dots.push({
      x: dotWorldX,
      y: dotWorldY,
      r: 4.2 * sc,
      color: theme.STRUCT_ARROW,
      alpha
    });

    const handleNullCell = (cellCenterOffsetX: number, side: 'L' | 'R', hasChild: boolean) => {
      const isActiveNull = Boolean(!hasChild && activeNull && activeNull.side === side);
      if (!hasChild && (showNulls || isActiveNull)) {
        const dotCol = isActiveNull && activeNull ? theme[activeNull.colorKey] : theme.STRUCT_ARROW;
        const cx = n.x + cellCenterOffsetX * sc;
        dots.push({
          x: cx,
          y: n.y,
          r: (isActiveNull ? 5.2 : 4.2) * sc,
          color: dotCol,
          alpha
        });

        if (isActiveNull) {
          overlays.push({
            id: `nullpill:${n.id}:${side}`,
            kind: 'pill',
            x: cx,
            y: n.y + (hh + 5 + 7.5) * sc,
            h: 15,
            padX: 10,
            radius: 4,
            fill: theme.PILL_BG,
            stroke: dotCol,
            lineWidth: 1.4,
            text: 'null',
            textColor: dotCol,
            font: '700 9.5px "IBM Plex Mono", monospace',
            alpha
          });
        }
      }
    };

    handleNullCell(xLeft + ptrW / 2, 'L', n.hasLeft);
    handleNullCell(xRight + ptrW / 2, 'R', n.hasRight);
  }

  const badges: RecordBadge[] = [];
  if (bst && showBalanceFactor) {
    badges.push({
      x: -2, y: -2, r: 10, fill: theme.BADGE_BG, stroke: theme.BADGE_DEPTH,
      lineWidth: 1.2, text: String(n.depth), textColor: theme.BADGE_DEPTH,
      font: '700 10px "Plus Jakarta Sans", sans-serif'
    }, {
      x: w + 2, y: -2, r: 10, fill: theme.BADGE_BG, stroke: theme.EDGE,
      lineWidth: 1.2, text: String(n.height), textColor: theme.EDGE,
      font: '700 10px "Plus Jakarta Sans", sans-serif'
    });
  } else if (showBalanceFactor) {
    const bfColor =
      Math.abs(n.bf) > 1 ? theme.BF_UNBALANCED : n.bf === 0 ? theme.BF_BALANCED : theme.BF_TILT;
    badges.push({
      x: w + 2,
      y: -2,
      r: 10,
      fill: theme.BADGE_BG,
      stroke: bfColor,
      lineWidth: 1.3,
      text: n.bf > 0 ? `+${n.bf}` : `${n.bf}`,
      textColor: bfColor,
      font: '700 9.5px "Plus Jakarta Sans", sans-serif'
    });
  }

  return {
    id: `node:${n.id}`,
    entityId: n.id,
    payload: n,
    interactive: true,
    shape: 'cells',
    x: n.x - hw,
    y: n.y - hh,
    w,
    h,
    scale: n.scale,
    alpha,
    ringColor: isHovered ? theme.RING_FOCUS : null,
    outlineColor: isHighlighted ? valFill : null,
    cells,
    badges,
    hitBoxes: [
      { shape: 'rect', x: 0, y: 0, w, h },
      { shape: 'rect', x: valLeft + hw, y: valTop + hh, w: valW, h: valH }
    ],
    tooltip: buildTooltip(n, theme, hh, bst, dictionary)
  };
}

function compileStructEdge(
  n: FlattenedAVLNode,
  pNode: FlattenedAVLNode | undefined,
  strokeColor: string,
  lineWidth: number,
  edgeAlpha: number,
  theme: ThemePalette,
  connectors: SceneConnector[],
  dots: SceneDot[],
  bst: boolean,
  dictionary: boolean
): void {
  if (n.parentX === undefined || n.parentY === undefined) return;
  const pScale = pNode ? pNode.scale : 1;
  const hw = (bst ? 57 : dictionary ? 86.5 : AVL_METRICS.structW) / 2;
  const hh = (AVL_METRICS.structH / 2) * pScale;
  const gap = AVL_METRICS.structCellGap;
  const ptrW = AVL_METRICS.structPtrW;
  const hW = dictionary ? 28 : AVL_METRICS.structHeightW;

  const leftCellCenterX = -hw + ptrW + gap + (bst ? 0 : hW + gap) + ptrW / 2;
  const rightCellCenterX = leftCellCenterX + ptrW + gap;
  const cellXOffset = (n.side === 'L' ? leftCellCenterX : rightCellCenterX) * pScale;

  const x1 = n.parentX + cellXOffset;
  const y1 = n.parentY;
  const x2 = n.x;
  const y2 = n.y - (AVL_METRICS.structH / 2) * n.scale - 3;

  const exitY = y1 + (2 * hh) / 3 + 8 * pScale;
  const useVerticalExit = y2 > exitY + 12;
  const head = Math.min(15, Math.max(11, lineWidth * 4.8));

  connectors.push({
    id: `edge:${n.parentId}->${n.id}`,
    route: 'verticalExitArrow',
    x1,
    y1,
    x2,
    y2,
    exitY,
    useVerticalExit,
    bend: 8 * pScale,
    color: strokeColor,
    lineWidth,
    head,
    alpha: edgeAlpha
  });

  dots.push({
    x: x1,
    y: y1,
    r: 4.2 * pScale,
    color: theme.STRUCT_ARROW,
    alpha: edgeAlpha
  });
}

export const AVLSceneCompiler: SceneCompiler<AVLNode | null, AVLTraceMeta, AVLViewOptions, AVLResolvedLayout> = {
  handlesInterpolation: true,

  compile(ctx: CompileContext<AVLNode | null, AVLTraceMeta, AVLViewOptions, AVLResolvedLayout>): CompiledScene {
    const { snapA, snapB, t, rawMorphProgress, playbackState, theme, viewOpts, hoveredRecordId, dimGroupIds } = ctx;
    const structView = Boolean(viewOpts.structView);
    const showBF = Boolean(viewOpts.showBalanceFactor);
    const showNulls = Boolean(viewOpts.showNulls);
    const bst = Boolean(viewOpts.bst);
    const dictionary = Boolean(viewOpts.dictionary);

    const guides: SceneGuide[] = [];
    const backConnectors: SceneConnector[] = [];
    const records: SceneRecord[] = [];
    const pointers: ScenePointer[] = [];
    const connectors: SceneConnector[] = [];
    const dots: SceneDot[] = [];
    const overlays: SceneOverlay[] = [];

    if (!snapA || (!snapA.state && !snapB?.state)) {
      if (structView) {
        pointers.push({
          id: 'ptr:root',
          label: 'root',
          labelPosition: 'left',
          labelColor: theme.STRUCT_ROOT_TEXT,
          labelFont: '600 15px "IBM Plex Mono", monospace',
          x: -AVL_METRICS.structPtrW / 2,
          y: 50,
          w: AVL_METRICS.structPtrW,
          h: AVL_METRICS.structH,
          fill: theme.STRUCT_ROOT_BG,
          dotColor: theme.STRUCT_ARROW,
          dotR: 4.2,
          alpha: 1
        });
      }
      return { guides, backConnectors, records, pointers, connectors, dots, overlays };
    }

    let nodesToDraw: FlattenedAVLNode[] = [];
    let floatingInfo: {
      x: number;
      y: number;
      scale: number;
      alpha: number;
      value: number;
      entryValue?: string;
      targetX: number;
      targetY: number;
      targetVal?: number;
      isNullTarget: boolean;
      pillOnly: boolean;
      showDecision: boolean;
    } | null = null;
    let arrowsToDraw: Array<{ from: number; to: number }> = [];
    let transferInfo: { from: number; to: number; val: number; label?: string; t: number } | null = null;
    let activeNull: AVLTraceMeta['activeNull'] = null;
    let pathIds: number[] = [];
    let unbalancedPathIds: number[] = [];
    let rotationSpec: {
      pivotId: number;
      childId: number;
      dir: 'CW' | 'CCW';
      layout: Map<number, AVLNodeLayoutPos>;
      alpha: number;
    } | null = null;

    const hh = halfH(structView, dictionary);
    const hw = halfW(structView, bst, dictionary);

    if (snapB) {
      nodesToDraw = interpolateNodes(snapA, snapB, t, structView, bst, dictionary);

      if (snapB.meta.floating) {
        const posB = getFloatingPos(snapB.resolved, snapB.meta.floating, structView, bst, dictionary);
        if (posB) {
          const isPillOnly = Boolean(snapB.meta.floating.pillOnly);
          let startX = posB.x;
          let startY = isPillOnly ? posB.y - 14 : posB.targetY - hh * 3.5;
          let alpha = Math.min(1, t * 1.4);

          if (snapA.meta.floating) {
            const posA = getFloatingPos(snapA.resolved, snapA.meta.floating, structView, bst, dictionary);
            if (posA) {
              startX = posA.x;
              startY = posA.y;
              alpha = 1;
            }
          }

          const activeFloat = t > 0.95 ? snapB.meta.floating : snapA.meta.floating || snapB.meta.floating;
          floatingInfo = {
            x: startX + (posB.x - startX) * t,
            y: startY + (posB.y - startY) * t,
            scale: 0.86,
            alpha,
            value: activeFloat.val,
            entryValue: activeFloat.entryValue,
            targetX: posB.targetX,
            targetY: posB.targetY,
            targetVal: activeFloat.targetVal,
            isNullTarget: Boolean(snapB.meta.floating.isNullTarget),
            pillOnly: isPillOnly,
            showDecision: snapB.meta.floating.targetVal !== undefined
          };
        }
      } else if (snapA.meta.floating && snapA.state === snapB.state && !snapA.meta.floating.pillOnly) {
        const posA = getFloatingPos(snapA.resolved, snapA.meta.floating, structView, bst, dictionary);
        if (posA) {
          floatingInfo = {
            x: posA.x + (posA.targetX - posA.x) * t,
            y: posA.y + (posA.targetY - posA.y) * t,
            scale: 0.86 * (1 - 0.35 * t),
            alpha: Math.max(0, 1 - t),
            value: snapA.meta.floating.val,
            entryValue: snapA.meta.floating.entryValue,
            targetX: posA.targetX,
            targetY: posA.targetY,
            targetVal: snapA.meta.floating.targetVal,
            isNullTarget: Boolean(snapA.meta.floating.isNullTarget),
            pillOnly: false,
            showDecision: false
          };
        }
      }

      if (snapB.meta.transfer) {
        transferInfo = {
          from: snapB.meta.transfer.from,
          to: snapB.meta.transfer.to,
          val: snapB.meta.transfer.val,
          label: snapB.meta.transfer.label,
          t
        };
      }

      arrowsToDraw = snapB.meta.arrows || [];
      activeNull = (t > 0.5 ? snapB.meta.activeNull : snapA.meta.activeNull) || null;
      pathIds = snapB.meta.pathIds || [];
      unbalancedPathIds = (t > 0.5 ? snapB.meta.unbalancedPathIds : snapA.meta.unbalancedPathIds) || [];

      if (playbackState === 'MORPH') {
        if (snapA.meta.rotation) {
          const alpha = Math.max(0, 1 - rawMorphProgress * 1.5);
          if (alpha > 0) {
            rotationSpec = { ...snapA.meta.rotation, layout: snapA.resolved.layout, alpha };
          }
        } else if (snapB.meta.rotation) {
          rotationSpec = {
            ...snapB.meta.rotation,
            layout: snapB.resolved.layout,
            alpha: Math.min(1, t * 1.6)
          };
        }
      } else if (snapB.meta.rotation) {
        rotationSpec = { ...snapB.meta.rotation, layout: snapB.resolved.layout, alpha: 1 };
      }
    } else {
      nodesToDraw = flattenNodes(snapA);
      arrowsToDraw = snapA.meta.arrows || [];
      activeNull = snapA.meta.activeNull || null;
      pathIds = snapA.meta.pathIds || [];
      unbalancedPathIds = snapA.meta.unbalancedPathIds || [];

      if (snapA.meta.rotation) {
        rotationSpec = { ...snapA.meta.rotation, layout: snapA.resolved.layout, alpha: 1 };
      }

      if (snapA.meta.floating) {
        const pos = getFloatingPos(snapA.resolved, snapA.meta.floating, structView, bst, dictionary);
        if (pos) {
          floatingInfo = {
            x: pos.x,
            y: pos.y,
            scale: 0.86,
            alpha: 1,
            value: snapA.meta.floating.val,
            entryValue: snapA.meta.floating.entryValue,
            targetX: pos.targetX,
            targetY: pos.targetY,
            targetVal: snapA.meta.floating.targetVal,
            isNullTarget: Boolean(snapA.meta.floating.isNullTarget),
            pillOnly: Boolean(snapA.meta.floating.pillOnly),
            showDecision: snapA.meta.floating.targetVal !== undefined
          };
        }
      }
    }

    if (nodesToDraw.length > 0) {
      let maxDepth = 0;
      nodesToDraw.forEach(n => {
        if (n.depth > maxDepth) maxDepth = n.depth;
      });
      const lvlH = levelHeight(structView, dictionary);
      const topOff = topOffset(structView, dictionary);
      for (let d = 0; d <= maxDepth; d++) {
        guides.push({ y: d * lvlH + topOff, label: `L${d}` });
      }
    }

    const nodeMap = new Map(nodesToDraw.map(n => [n.id, n]));
    const pathEdgeSet = buildPathEdgeSet(pathIds);
    const unbalancedEdgeSet = buildPathEdgeSet(unbalancedPathIds);

    if (structView) {
      const rootNode = nodesToDraw.find(n => n.parentId === null) || null;
      let rx = 0;
      let ry = 70;
      let rootAlpha = 1;
      if (rootNode) {
        rx = rootNode.x;
        ry = rootNode.y - (AVL_METRICS.structH / 2) * rootNode.scale - 58;
        rootAlpha = rootNode.alpha;
        if (dimGroupIds && !dimGroupIds.has(rootNode.id)) rootAlpha *= 0.35;
      }

      pointers.push({
        id: 'ptr:root',
        label: 'root',
        labelPosition: 'left',
        labelColor: theme.STRUCT_ROOT_TEXT,
        labelFont: '600 15px "IBM Plex Mono", monospace',
        x: rx - AVL_METRICS.structPtrW / 2,
        y: ry - AVL_METRICS.structH / 2,
        w: AVL_METRICS.structPtrW,
        h: AVL_METRICS.structH,
        fill: theme.STRUCT_ROOT_BG,
        showDot: false,
        alpha: rootAlpha
      });

      if (rootNode) {
        connectors.push({
          id: 'ptr:root->rootNode',
          route: 'straight',
          x1: rx,
          y1: ry,
          x2: rootNode.x,
          y2: rootNode.y - (AVL_METRICS.structH / 2) * rootNode.scale - 3,
          color: theme.STRUCT_ARROW,
          alpha: rootAlpha,
          lineWidth: 2.5,
          head: 13
        });
      }

      dots.push({
        x: rx,
        y: ry,
        r: 4.2,
        color: theme.STRUCT_ARROW,
        alpha: rootAlpha
      });

      nodesToDraw.forEach(n => {
        let nodeAlpha = n.alpha;
        const isHovered = hoveredRecordId === `node:${n.id}`;
        if (dimGroupIds && !dimGroupIds.has(n.id)) nodeAlpha *= 0.35;
        const nodeActiveNull = activeNull && activeNull.nodeId === n.id ? activeNull : null;
        records.push(
          compileStructRecord(n, theme, showBF, showNulls, nodeActiveNull, isHovered, nodeAlpha, connectors, dots, overlays, bst, dictionary)
        );
      });

      nodesToDraw.forEach(n => {
        if (n.parentX === undefined) return;
        const edgeKey = `${n.parentId}->${n.id}`;
        if (pathEdgeSet.has(edgeKey) || unbalancedEdgeSet.has(edgeKey)) return;
        const pNode = nodeMap.get(n.parentId!);
        let edgeAlpha = n.edgeAlpha !== undefined ? n.edgeAlpha : pNode ? Math.min(n.alpha, pNode.alpha) : n.alpha;
        if (dimGroupIds && (!dimGroupIds.has(n.id) || !dimGroupIds.has(n.parentId!))) edgeAlpha *= 0.25;
        compileStructEdge(n, pNode, theme.STRUCT_ARROW, 2.5, edgeAlpha, theme, connectors, dots, bst, dictionary);
      });

      if (pathEdgeSet.size > 0) {
        nodesToDraw.forEach(n => {
          if (n.parentX === undefined) return;
          const edgeKey = `${n.parentId}->${n.id}`;
          if (!pathEdgeSet.has(edgeKey) || unbalancedEdgeSet.has(edgeKey)) return;
          const pNode = nodeMap.get(n.parentId!);
          const edgeAlpha = n.edgeAlpha !== undefined ? n.edgeAlpha : n.alpha;
          compileStructEdge(n, pNode, theme.PATH_EDGE, 3.6, edgeAlpha, theme, connectors, dots, bst, dictionary);
        });
      }

      if (unbalancedEdgeSet.size > 0) {
        nodesToDraw.forEach(n => {
          if (n.parentX === undefined) return;
          if (!unbalancedEdgeSet.has(`${n.parentId}->${n.id}`)) return;
          const pNode = nodeMap.get(n.parentId!);
          compileStructEdge(n, pNode, theme.UNBALANCED_EDGE, 4.2, 1, theme, connectors, dots, bst, dictionary);
        });
      }
    } else {
      const r = dictionary ? 30 : AVL_METRICS.nodeRadius;
      const getSegment = (n: FlattenedAVLNode, pNode?: FlattenedAVLNode) => {
        if (n.parentX === undefined || n.parentY === undefined) return null;
        const dx = n.x - n.parentX;
        const dy = n.y - n.parentY;
        const len = Math.hypot(dx, dy);
        const rStart = r * (pNode ? pNode.scale : 1);
        const rEnd = r * n.scale;
        if (len <= rStart + rEnd) return null;
        const ux = dx / len;
        const uy = dy / len;
        return {
          x1: n.parentX + ux * rStart,
          y1: n.parentY + uy * rStart,
          x2: n.x - ux * rEnd,
          y2: n.y - uy * rEnd
        };
      };

      nodesToDraw.forEach(n => {
        if (n.parentX === undefined) return;
        const edgeKey = `${n.parentId}->${n.id}`;
        if (pathEdgeSet.has(edgeKey) || unbalancedEdgeSet.has(edgeKey)) return;
        const pNode = nodeMap.get(n.parentId!);
        const seg = getSegment(n, pNode);
        if (!seg) return;
        let edgeAlpha = n.edgeAlpha !== undefined ? n.edgeAlpha : pNode ? Math.min(n.alpha, pNode.alpha) : n.alpha;
        if (dimGroupIds && (!dimGroupIds.has(n.id) || !dimGroupIds.has(n.parentId!))) edgeAlpha *= 0.25;
        backConnectors.push({
          id: `edge:${edgeKey}`,
          route: 'line',
          ...seg,
          color: theme.EDGE,
          lineWidth: 2.5,
          alpha: edgeAlpha
        });
      });

      if (pathEdgeSet.size > 0) {
        nodesToDraw.forEach(n => {
          if (n.parentX === undefined) return;
          const edgeKey = `${n.parentId}->${n.id}`;
          if (!pathEdgeSet.has(edgeKey) || unbalancedEdgeSet.has(edgeKey)) return;
          const pNode = nodeMap.get(n.parentId!);
          const seg = getSegment(n, pNode);
          if (!seg) return;
          backConnectors.push({
            id: `pathedge:${edgeKey}`,
            route: 'line',
            ...seg,
            color: theme.PATH_EDGE,
            lineWidth: 4.5,
            roundCap: true,
            alpha: n.edgeAlpha !== undefined ? n.edgeAlpha : n.alpha
          });
        });
      }

      if (unbalancedEdgeSet.size > 0) {
        nodesToDraw.forEach(n => {
          if (n.parentX === undefined) return;
          const edgeKey = `${n.parentId}->${n.id}`;
          if (!unbalancedEdgeSet.has(edgeKey)) return;
          const pNode = nodeMap.get(n.parentId!);
          const seg = getSegment(n, pNode);
          if (!seg) return;
          backConnectors.push({
            id: `unbedge:${edgeKey}`,
            route: 'line',
            ...seg,
            color: theme.UNBALANCED_EDGE,
            lineWidth: 5.5,
            roundCap: true,
            alpha: 1
          });
        });
      }

      const compileNullSide = (n: FlattenedAVLNode, side: 'L' | 'R', baseAlpha: number) => {
        const isActive = Boolean(activeNull && activeNull.nodeId === n.id && activeNull.side === side);
        if (!showNulls && !isActive) return;
        const col = isActive && activeNull ? theme[activeNull.colorKey] : theme.NULL_LINK;
        const spread = isActive ? 10 : 8;
        const drop = isActive ? 12 : 15;
        const dir = side === 'L' ? -1 : 1;
        const x1 = n.x + r * 0.5 * dir;
        const y1 = n.y + r * 0.8;
        const x2 = n.x + (r + spread) * dir;
        const y2 = n.y + r + drop;

        backConnectors.push({
          id: `null:${n.id}:${side}`,
          route: 'nullTick',
          x1,
          y1,
          x2,
          y2,
          perpSize: isActive ? 9 : 6,
          color: col,
          lineWidth: isActive ? 3.5 : 2.5,
          alpha: baseAlpha
        });

        if (isActive) {
          overlays.push({
            id: `nullpill:${n.id}:${side}`,
            kind: 'pill',
            x: x2,
            y: y2 + 3 + 7.5,
            h: 15,
            padX: 10,
            radius: 4,
            fill: theme.PILL_BG,
            stroke: col,
            lineWidth: 1.4,
            text: 'null',
            textColor: col,
            font: '700 9.5px "IBM Plex Mono", monospace',
            alpha: baseAlpha
          });
        }
      };

      nodesToDraw.forEach(n => {
        let baseAlpha = n.alpha;
        if (dimGroupIds && !dimGroupIds.has(n.id)) baseAlpha *= 0.25;
        if (!n.hasLeft) compileNullSide(n, 'L', baseAlpha);
        if (!n.hasRight) compileNullSide(n, 'R', baseAlpha);

        let nodeAlpha = n.alpha;
        const isHovered = hoveredRecordId === `node:${n.id}`;
        if (dimGroupIds && !dimGroupIds.has(n.id)) nodeAlpha *= 0.35;
        records.push(compileCircleRecord(n, theme, showBF, isHovered, nodeAlpha, bst, dictionary));
      });
    }

    if (rotationSpec && rotationSpec.layout && rotationSpec.alpha > 0) {
      const pivotPos = rotationSpec.layout.get(rotationSpec.pivotId);
      const childPos = rotationSpec.layout.get(rotationSpec.childId);
      if (pivotPos && childPos) {
        const startX = childPos.x;
        const startY = childPos.y - hh;
        const endY = pivotPos.y;
        const arcHeight = 58;
        const sideOffset = 38;
        const startBulge = 28;
        let endX: number;
        let endX2: number;
        let cp1X: number;
        let cp1Y: number;
        let cp2X: number;
        let cp2Y: number;

        if (rotationSpec.dir === 'CW') {
          endX = pivotPos.x - hw;
          endX2 = pivotPos.x - hw * 1.2;
          cp1X = startX - startBulge;
          cp1Y = startY - arcHeight;
          cp2X = endX - sideOffset;
          cp2Y = endY;
        } else {
          endX = pivotPos.x + hw;
          endX2 = pivotPos.x + hw * 1.2;
          cp1X = startX + startBulge;
          cp1Y = startY - arcHeight;
          cp2X = endX + sideOffset;
          cp2Y = endY;
        }

        connectors.push({
          id: 'rotation:arrow',
          route: 'bezierArrow',
          x1: startX,
          y1: startY,
          x2: endX,
          y2: endY,
          endX2,
          cp1X,
          cp1Y,
          cp2X,
          cp2Y,
          color: theme.ARROW,
          lineWidth: 4.5,
          head: 15,
          alpha: rotationSpec.alpha
        });
      }
    }

    const getLineGeometry = (fromX: number, fromY: number, toX: number, toY: number) => {
      const dx = toX - fromX;
      const dy = toY - fromY;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const pad = (structView ? hh : dictionary ? 30 : AVL_METRICS.nodeRadius) + 5;
      return {
        startX: fromX + ux * pad,
        startY: fromY + uy * pad,
        endX: toX - ux * (pad + 1),
        endY: toY - uy * (pad + 1)
      };
    };

    for (const arr of arrowsToDraw) {
      const n1 = nodeMap.get(arr.from);
      const n2 = nodeMap.get(arr.to);
      if (n1 && n2) {
        const { startX, startY, endX, endY } = getLineGeometry(n1.x, n1.y, n2.x, n2.y);
        connectors.push({
          id: `replace:${arr.from}->${arr.to}`,
          route: 'straight',
          x1: startX,
          y1: startY,
          x2: endX,
          y2: endY,
          color: theme.ARROW,
          lineWidth: 3,
          head: 15,
          alpha: 1
        });
      }
    }

    if (transferInfo) {
      const n1 = nodeMap.get(transferInfo.from);
      const n2 = nodeMap.get(transferInfo.to);
      if (n1 && n2) {
        const { startX, startY, endX, endY } = getLineGeometry(n1.x, n1.y, n2.x, n2.y);
        connectors.push({
          id: 'transfer:line',
          route: 'straight',
          x1: startX,
          y1: startY,
          x2: endX,
          y2: endY,
          color: theme.ARROW,
          lineWidth: 3,
          dashed: true,
          showHead: false,
          alpha: 0.55
        });

        const px = startX + (endX - startX) * transferInfo.t;
        const py = startY + (endY - startY) * transferInfo.t;
        overlays.push({
          id: 'transfer:pill',
          kind: 'pill',
          x: px,
          y: py,
          h: 24,
          padX: 14,
          radius: 12,
          fill: theme.PIVOT,
          stroke: '#FFFFFF',
          lineWidth: 2,
          text: transferInfo.label ?? String(transferInfo.val),
          textColor: '#FFFFFF',
          font: '700 13px "Plus Jakarta Sans", sans-serif',
          alpha: 1
        });
      }
    }

    if (floatingInfo) {
      const { x, y, scale, alpha, value, targetX, targetY, targetVal, isNullTarget, pillOnly, showDecision } =
        floatingInfo;
      const r = dictionary ? 30 : AVL_METRICS.nodeRadius;

      if (!pillOnly) {
        if (!isNullTarget && y < targetY - hh) {
          overlays.push({
            id: 'floating:tether',
            kind: 'dashedLine',
            x1: x,
            y1: y + r * scale,
            x2: targetX,
            y2: targetY - hh,
            color: theme.NEW,
            lineWidth: 2,
            alpha
          });
        }

        const str = String(value);
        const fontSize = str.length <= 2 ? 21 : str.length === 3 ? 17 : str.length === 4 ? 14 : 11;
        records.push({
          id: 'floating:node',
          interactive: false,
          shape: 'circle',
          x,
          y,
          r,
          scale,
          alpha,
          fill: theme.NEW,
          stroke: theme.NEW,
          lineWidth: 3,
          text: dictionary ? undefined : str,
          textColor: '#FFFFFF',
          font: `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`,
          textLines: dictionary ? [
            { text: str, y: -9, color: '#FFFFFF', font: '700 15px "Plus Jakarta Sans", sans-serif' },
            { text: floatingInfo.entryValue ?? '', y: 12, color: '#FFFFFF', font: '600 11px "Plus Jakarta Sans", sans-serif' }
          ] : undefined,
          separator: dictionary ? { x1: -r * 0.65, x2: r * 0.65, y: 1.5, color: 'rgba(255,255,255,0.35)' } : undefined,
          badges: []
        });
      }

      if (showDecision && targetVal !== undefined) {
        let text: string;
        let pillColor: string;
        if (value < targetVal) {
          text = `${value} < ${targetVal} → L`;
          pillColor = theme.VISIT;
        } else if (value > targetVal) {
          text = `${value} > ${targetVal} → R`;
          pillColor = theme.VISIT;
        } else {
          text = `${value} = ${targetVal}`;
          pillColor = theme.FOUND;
        }

        overlays.push({
          id: 'floating:decision',
          kind: 'pill',
          x: pillOnly ? x : x + r + 10 + (text.length * 3.5 + 8),
          y,
          h: 22,
          padX: 14,
          radius: 11,
          fill: theme.PILL_BG,
          stroke: pillColor,
          lineWidth: 1.5,
          text,
          textColor: theme.PILL_TEXT,
          font: '700 11.5px "Plus Jakarta Sans", sans-serif',
          alpha
        });
      }
    }

    const sequence = snapB?.meta.sequence || snapA.meta.sequence;
    return { guides, backConnectors, records, pointers, connectors, dots, overlays,
      sequenceRibbon: bst && sequence?.length ? { label: 'In-Order:', values: sequence, theme } : undefined };
  }
};

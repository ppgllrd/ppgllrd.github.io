(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const leftist = (domains.leftist = domains.leftist || {});

  function indexForest(roots, layout) {
    const map = new Map();
    const walk = node => {
      if (!node) return;
      const pos = layout.get(node.id);
      if (!pos) return;
      map.set(node.id, {
        node,
        x: pos.x,
        y: pos.y,
        depth: pos.depth,
        rootIndex: pos.rootIndex,
        pId: pos.parentId,
        side: pos.side,
        leftWeight: pos.leftWeight,
        rightWeight: pos.rightWeight
      });
      walk(node.left);
      walk(node.right);
    };
    (roots || []).forEach(walk);
    return map;
  }

  function isInactiveInSnap(snap, rootIndex) {
    const focus = snap?.meta?.focusIndices;
    if (!focus) return false;
    return !focus.includes(rootIndex);
  }

  function isOutsideCallInSnap(snap, nodeId) {
    const active = snap?.meta?.activeIds;
    if (!active) return false;
    return !active.has(nodeId);
  }

  function flattenForest(snap) {
    const res = [];
    const layout = snap.resolved.layout;
    const roots = snap.state?.roots || [];
    const meta = snap.meta || {};

    const walk = (n, p, side) => {
      if (!n) return;
      const pos = layout.get(n.id);
      if (!pos) return;
      const pPos = p ? layout.get(p.id) : null;

      res.push({
        id: n.id,
        x: pos.x,
        y: pos.y,
        val: n.val,
        weight: n.weight,
        leftWeight: pos.leftWeight,
        rightWeight: pos.rightWeight,
        depth: pos.depth,
        isEmptySlot: Boolean(n.isEmptySlot),
        isTree2: Boolean(meta.tree2Ids?.has(n.id)),
        colorKey: meta.highlights?.get(n.id) || null,
        highlightWeight: Boolean(meta.weightHighlights?.has(n.id)),
        slotLabel: meta.slotLabels?.get(n.id) || null,
        isSwapping: Boolean(meta.swapNodeIds?.has(n.id)),
        inactive: isInactiveInSnap(snap, pos.rootIndex),
        outsideCall: isOutsideCallInSnap(snap, n.id),
        scale: 1,
        alpha: 1,
        parentId: p ? p.id : null,
        parentX: pPos ? pPos.x : undefined,
        parentY: pPos ? pPos.y : undefined,
        side,
        hasLeft: Boolean(n.left),
        hasRight: Boolean(n.right),
        unassignedLeft: Boolean(n.unassignedLeft),
        unassignedRight: Boolean(n.unassignedRight)
      });
      walk(n.left, n, 'L');
      walk(n.right, n, 'R');
    };

    roots.forEach(r => walk(r, null, null));
    return res;
  }

  function interpolateForest(snapA, snapB, t) {
    const mapA = indexForest(snapA.state?.roots, snapA.resolved.layout);
    const mapB = indexForest(snapB.state?.roots, snapB.resolved.layout);

    const result = [];
    const allIds = new Set([...mapA.keys(), ...mapB.keys()]);

    allIds.forEach(id => {
      const dA = mapA.get(id);
      const dB = mapB.get(id);

      if (dA && dB) {
        const x = dA.x + (dB.x - dA.x) * t;
        const y = dA.y + (dB.y - dA.y) * t;
        const refSnap = t > 0.5 ? snapB : snapA;
        const refEntry = t > 0.5 ? dB : dA;
        const refNode = refEntry.node;
        const meta = refSnap.meta || {};

        let pX;
        let pY;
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
          val: refNode.val,
          weight: refNode.weight,
          leftWeight: refEntry.leftWeight,
          rightWeight: refEntry.rightWeight,
          depth: refEntry.depth,
          isEmptySlot: Boolean(refNode.isEmptySlot),
          isTree2: Boolean(meta.tree2Ids?.has(id)),
          colorKey: meta.highlights?.get(id) || null,
          highlightWeight: Boolean(meta.weightHighlights?.has(id)),
          slotLabel: meta.slotLabels?.get(id) || null,
          isSwapping: Boolean(meta.swapNodeIds?.has(id)),
          inactive: isInactiveInSnap(refSnap, refEntry.rootIndex),
          outsideCall: isOutsideCallInSnap(refSnap, id),
          scale: 1,
          alpha: 1,
          parentId: dB.pId,
          parentX: pX,
          parentY: pY,
          side: dB.side,
          hasLeft: Boolean(refNode.left),
          hasRight: Boolean(refNode.right),
          unassignedLeft: Boolean(refNode.unassignedLeft),
          unassignedRight: Boolean(refNode.unassignedRight)
        });
      } else if (dB && !dA) {
        const refNode = dB.node;
        const metaB = snapB.meta || {};
        let pX;
        let pY;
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
          x: dB.x,
          y: dB.y,
          val: refNode.val,
          weight: refNode.weight,
          leftWeight: dB.leftWeight,
          rightWeight: dB.rightWeight,
          depth: dB.depth,
          isEmptySlot: Boolean(refNode.isEmptySlot),
          isTree2: Boolean(metaB.tree2Ids?.has(id)),
          colorKey: metaB.highlights?.get(id) || null,
          highlightWeight: Boolean(metaB.weightHighlights?.has(id)),
          slotLabel: metaB.slotLabels?.get(id) || null,
          isSwapping: Boolean(metaB.swapNodeIds?.has(id)),
          inactive: isInactiveInSnap(snapB, dB.rootIndex),
          outsideCall: isOutsideCallInSnap(snapB, id),
          scale: 0.45 + 0.55 * t,
          alpha: Math.min(1, t * 1.4),
          parentId: dB.pId,
          parentX: pX,
          parentY: pY,
          side: dB.side,
          hasLeft: Boolean(refNode.left),
          hasRight: Boolean(refNode.right),
          unassignedLeft: Boolean(refNode.unassignedLeft),
          unassignedRight: Boolean(refNode.unassignedRight)
        });
      } else if (dA && !dB) {
        const refNode = dA.node;
        const metaA = snapA.meta || {};
        let pX;
        let pY;
        if (dA.pId !== null) {
          const pdA = mapA.get(dA.pId);
          if (pdA) {
            pX = pdA.x;
            pY = pdA.y;
          }
        }
        const isEmpty = Boolean(refNode.isEmptySlot);

        result.push({
          id,
          x: dA.x,
          y: dA.y,
          val: refNode.val,
          weight: refNode.weight,
          leftWeight: dA.leftWeight,
          rightWeight: dA.rightWeight,
          depth: dA.depth,
          isEmptySlot: isEmpty,
          isTree2: Boolean(metaA.tree2Ids?.has(id)),
          colorKey: isEmpty ? null : 'DELETE',
          highlightWeight: false,
          slotLabel: metaA.slotLabels?.get(id) || null,
          isSwapping: false,
          inactive: isInactiveInSnap(snapA, dA.rootIndex),
          outsideCall: isOutsideCallInSnap(snapA, id),
          scale: isEmpty ? Math.max(0.4, 1 - t * 0.5) : Math.max(0, 1 - t * 0.85),
          alpha: Math.max(0, 1 - t * (isEmpty ? 1.4 : 1)),
          parentId: dA.pId,
          parentX: pX,
          parentY: pY,
          side: dA.side,
          hasLeft: Boolean(refNode.left),
          hasRight: Boolean(refNode.right),
          unassignedLeft: Boolean(refNode.unassignedLeft),
          unassignedRight: Boolean(refNode.unassignedRight)
        });
      }
    });

    return result;
  }

  function buildTooltip(n, theme, structView) {
    const { LEFTIST_METRICS, getEmptySlotPointerY, halfH } = leftist;
    const isLeftistOk = n.leftWeight >= n.rightWeight;
    const text = n.isEmptySlot
      ? `Empty Subheap (${n.slotLabel || '∅'}) | Weight: 0`
      : `Weight: ${n.weight} (L: ${n.leftWeight}, R: ${n.rightWeight}) | ${isLeftistOk ? 'Leftist OK' : 'Violation (L < R)'} | Depth: ${n.depth}`;

    let anchorY;
    if (structView && n.isEmptySlot) {
      anchorY = getEmptySlotPointerY(n.y, n.scale) - (LEFTIST_METRICS.structH / 2) * n.scale;
    } else {
      const hasVisibleTag = Boolean(n.slotLabel && !structView && !n.inactive);
      const extraTop = hasVisibleTag ? 22 : 0;
      const topH = !structView && n.isEmptySlot ? 16 : halfH(structView);
      anchorY = n.y - topH - extraTop;
    }

    return {
      text,
      color: n.isEmptySlot && !structView ? theme.EMPTY_TEXT : theme.PTR_BLUE,
      anchorY
    };
  }

  function compileCircleNodeRecord(n, theme, isHovered, alpha) {
    const { LEFTIST_METRICS } = leftist;
    const r = LEFTIST_METRICS.nodeRadius;

    if (n.isEmptySlot) {
      return {
        id: `node:${n.id}`,
        entityId: n.id,
        payload: n,
        interactive: true,
        shape: 'emptySlot',
        x: n.x,
        y: n.y,
        scale: n.scale,
        alpha,
        stemColor: theme.PTR_BLUE,
        pillText: '∅ (w=0)',
        pillFill: n.inactive ? theme.INACTIVE_FILL : theme.EMPTY_FILL,
        pillStroke: n.inactive ? theme.INACTIVE_EDGE : theme.EMPTY_STROKE,
        pillTextColor: n.inactive ? theme.TEXT_MUTED : theme.EMPTY_TEXT,
        topTag: n.slotLabel
          ? {
              text: n.slotLabel,
              bg: theme.SLOT_TAG_BG,
              textColor: theme.TEXT_ON_SOLID,
              topOffset: 16
            }
          : null,
        hitBoxes: [{ shape: 'rect', x: -26, y: -20, w: 52, h: 48 }],
        tooltip: buildTooltip(n, theme, false)
      };
    }

    let fill;
    let textColor;
    if (n.inactive) {
      fill = theme.INACTIVE_FILL;
      textColor = theme.TEXT_MUTED;
    } else if (n.colorKey === 'DELETE') {
      fill = theme.DELETE;
      textColor = theme.TEXT_ON_SOLID;
    } else if (n.colorKey === 'COMPARE') {
      fill = theme.CHECK;
      textColor = theme.CHECK_TEXT;
    } else if (n.colorKey === 'MINIMUM') {
      fill = theme.CHECK;
      textColor = theme.CHECK_TEXT;
    } else if (n.isTree2) {
      fill = theme.SECONDARY_FILL;
      textColor = theme.SECONDARY_TEXT;
    } else {
      fill = theme.NODE_VAL_BG;
      textColor = theme.VAL_TEXT;
    }

    const str = String(n.val);
    const fontSize = str.length <= 2 ? 21 : str.length === 3 ? 17 : str.length === 4 ? 14 : 11;

    const badgeFill = n.inactive
      ? theme.BADGE_BG
      : n.highlightWeight
        ? theme.DELETE
        : theme.BADGE_BG;
    const badgeStroke = n.inactive
      ? theme.INACTIVE_STROKE
      : n.highlightWeight
        ? theme.DELETE
        : theme.NODE_PTR_BORDER;
    const badgeTextCol = n.inactive
      ? theme.TEXT_MUTED
      : n.highlightWeight
        ? theme.TEXT_ON_SOLID
        : theme.NODE_PTR_BORDER;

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
      stroke: n.inactive ? theme.INACTIVE_STROKE : fill,
      lineWidth: 2.2,
      ringColor: isHovered ? theme.RING_FOCUS : null,
      text: str,
      textColor,
      font: `700 ${fontSize}px "Segoe UI", Arial, sans-serif`,
      badges: [
        {
          x: r * 0.72,
          y: -r * 0.72,
          r: 10,
          fill: badgeFill,
          stroke: badgeStroke,
          lineWidth: 1.2,
          text: String(n.weight),
          textColor: badgeTextCol,
          font: '700 10px "Segoe UI", Arial, sans-serif'
        }
      ],
      topTag:
        n.slotLabel && !n.inactive
          ? {
              text: n.slotLabel,
              bg: theme.SLOT_TAG_BG,
              textColor: theme.TEXT_ON_SOLID,
              topOffset: r
            }
          : null,
      hitBoxes: [{ shape: 'circle', offsetX: 0, offsetY: 0, r }],
      tooltip: buildTooltip(n, theme, false)
    };
  }

  function compileStructNodeRecord(n, theme, showNulls, isHovered, alpha, connectors, dots, overlays, violationNull) {
    const { LEFTIST_METRICS, getValBoxWidth, getEmptySlotPointerY } = leftist;
    const ptrW = LEFTIST_METRICS.structPtrW;
    const wW = LEFTIST_METRICS.structWeightW;
    const gap = LEFTIST_METRICS.structCellGap;
    const w = LEFTIST_METRICS.structW;
    const h = LEFTIST_METRICS.structH;
    const hw = w / 2;
    const hh = h / 2;

    if (n.isEmptySlot) {
      const rx = n.x;
      const ry = getEmptySlotPointerY(n.y, 1);
      const label = (n.slotLabel || 'null').replace(' (empty)', '');
      const boxFill = n.inactive ? theme.INACTIVE_FILL : theme.NODE_PTR_BG;
      const dotCol = n.inactive ? theme.TEXT_MUTED : theme.PTR_BLUE;
      const labelCol = n.inactive ? theme.TEXT_MUTED : theme.TEXT_DARK;

      return {
        id: `node:${n.id}`,
        entityId: n.id,
        payload: n,
        interactive: true,
        shape: 'cells',
        x: rx - ptrW / 2,
        y: ry - h / 2,
        w: ptrW,
        h,
        scale: n.scale,
        alpha,
        ringColor: isHovered ? theme.RING_FOCUS : null,
        leftLabel: {
          text: label,
          offsetX: -7,
          offsetY: h / 2 + 0.5,
          font: '600 15px "Consolas", monospace',
          color: labelCol
        },
        cells: [
          {
            offsetX: 0,
            offsetY: 0,
            w: ptrW,
            h,
            radius: 4,
            fill: boxFill,
            dotColor: dotCol,
            dotR: 4.2
          }
        ],
        badges: [],
        hitBoxes: [{ shape: 'rect', x: -6, y: -4, w: ptrW + 12, h: h + 8 }],
        tooltip: buildTooltip(n, theme, true)
      };
    }

    const valW = getValBoxWidth(n.val);
    const valH = LEFTIST_METRICS.structValH;
    const valLeft = -hw - LEFTIST_METRICS.structValGap - valW;
    const valTop = -hh;

    const xElem = -hw;
    const xWeight = xElem + ptrW + gap;
    const xLeft = xWeight + wW + gap;
    const xRight = xLeft + ptrW + gap;

    let valFill;
    let valTextCol;
    let isHighlighted = false;
    if (n.inactive) {
      valFill = theme.INACTIVE_FILL;
      valTextCol = theme.TEXT_MUTED;
    } else if (n.colorKey === 'DELETE') {
      valFill = theme.DELETE;
      valTextCol = theme.TEXT_ON_SOLID;
      isHighlighted = true;
    } else if (n.colorKey === 'COMPARE') {
      valFill = theme.CHECK;
      valTextCol = theme.CHECK_TEXT;
      isHighlighted = true;
    } else if (n.colorKey === 'MINIMUM') {
      valFill = theme.CHECK;
      valTextCol = theme.CHECK_TEXT;
      isHighlighted = true;
    } else if (n.isTree2) {
      valFill = theme.SECONDARY_FILL;
      valTextCol = theme.SECONDARY_TEXT;
    } else {
      valFill = theme.NODE_VAL_BG;
      valTextCol = theme.VAL_TEXT;
    }

    const elemCellFill = n.inactive ? theme.INACTIVE_FILL : theme.STRUCT_ELEM_PTR_BG;
    const ptrCellFill = n.inactive ? theme.INACTIVE_FILL : theme.NODE_PTR_BG;
    const arrowCol = n.inactive ? theme.INACTIVE_EDGE : theme.PTR_BLUE;
    const dotCol = n.inactive ? theme.TEXT_MUTED : theme.PTR_BLUE;

    let weightCellFill = theme.STRUCT_META_BG;
    let weightTextCol = theme.STRUCT_META_TEXT;
    if (n.inactive) {
      weightCellFill = theme.INACTIVE_FILL;
      weightTextCol = theme.TEXT_MUTED;
    } else if (n.highlightWeight) {
      weightCellFill = theme.DELETE;
      weightTextCol = theme.TEXT_ON_SOLID;
    }

    const str = String(n.val);
    const valFontSize = str.length <= 2 ? 20 : str.length === 3 ? 16 : str.length === 4 ? 13 : 11;
    const wStr = String(n.weight);
    const wFontSize = wStr.length <= 2 ? 20 : 15;

    const cells = [
      {
        offsetX: valLeft + hw,
        offsetY: valTop + hh,
        w: valW,
        h: valH,
        radius: 4,
        fill: valFill,
        text: str,
        textColor: valTextCol,
        font: `600 ${valFontSize}px "Segoe UI", Arial, sans-serif`
      },
      {
        offsetX: xElem + hw,
        offsetY: 0,
        w: ptrW,
        h,
        radius: 4,
        fill: elemCellFill
      },
      {
        offsetX: xWeight + hw,
        offsetY: 0,
        w: wW,
        h,
        radius: 4,
        fill: weightCellFill,
        text: wStr,
        textColor: weightTextCol,
        font: `600 ${wFontSize}px "Segoe UI", Arial, sans-serif`
      },
      {
        offsetX: xLeft + hw,
        offsetY: 0,
        w: ptrW,
        h,
        radius: 4,
        fill: ptrCellFill
      },
      {
        offsetX: xRight + hw,
        offsetY: 0,
        w: ptrW,
        h,
        radius: 4,
        fill: ptrCellFill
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
        color: arrowCol,
        alpha,
        lineWidth: 2.2 * sc,
        head: 10 * sc
      });
      dots.push({
        x: dotWorldX,
        y: dotWorldY,
        r: 4.2 * sc,
        color: dotCol,
        alpha
      });

      const leftCenterX = xLeft + ptrW / 2;
      const rightCenterX = xRight + ptrW / 2;
      const isViolationLeft = Boolean(violationNull && violationNull.nodeId === n.id && violationNull.side === 'L');

      if (!n.hasLeft) {
        if (n.unassignedLeft) {
          connectors.push({
            id: `struct:unassigned:${n.id}:L`,
            route: 'line',
            dashed: true,
            x1: n.x + leftCenterX * sc,
            y1: n.y,
            x2: n.x + (leftCenterX - 14) * sc,
            y2: n.y + (hh + 24) * sc,
            color: arrowCol,
            lineWidth: 2.4 * sc,
            alpha
          });
        } else if (isViolationLeft) {
          const x1 = n.x + leftCenterX * sc;
          const y1 = n.y;
          const x2 = n.x + (leftCenterX - 10) * sc;
          const y2 = n.y + (hh + 18) * sc;
          connectors.push({
            id: `struct:violation:${n.id}:L`,
            route: 'nullTick',
            x1,
            y1,
            x2,
            y2,
            perpSize: 7 * sc,
            color: theme.DELETE,
            lineWidth: 3 * sc,
            alpha
          });
          overlays.push({
            id: `pill:violation:${n.id}`,
            kind: 'pill',
            x: x2,
            y: y2 + 13 * sc,
            text: 'null (w=0)',
            bg: theme.EMPTY_FILL,
            borderColor: theme.DELETE,
            textColor: theme.DELETE,
            font: '700 10px "Segoe UI", Arial, sans-serif',
            alpha
          });
          dots.push({
            x: x1,
            y: y1,
            r: 4.2 * sc,
            color: theme.DELETE,
            alpha
          });
        } else if (showNulls) {
          dots.push({
            x: n.x + leftCenterX * sc,
            y: n.y,
            r: 4.2 * sc,
            color: dotCol,
            alpha
          });
        }
      }

      if (!n.hasRight) {
        if (n.unassignedRight) {
          connectors.push({
            id: `struct:unassigned:${n.id}:R`,
            route: 'line',
            dashed: true,
            x1: n.x + rightCenterX * sc,
            y1: n.y,
            x2: n.x + (rightCenterX + 14) * sc,
            y2: n.y + (hh + 24) * sc,
            color: arrowCol,
            lineWidth: 2.4 * sc,
            alpha
          });
        } else if (showNulls) {
          dots.push({
            x: n.x + rightCenterX * sc,
            y: n.y,
            r: 4.2 * sc,
            color: dotCol,
            alpha
          });
        }
      }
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
      badges: [],
      hitBoxes: [
        { shape: 'rect', x: 0, y: 0, w, h },
        { shape: 'rect', x: valLeft + hw, y: valTop + hh, w: valW, h: valH }
      ],
      tooltip: buildTooltip(n, theme, true)
    };
  }

  function compileStructEdge(n, pNode, strokeColor, edgeAlpha, theme, connectors, dots, isPathEdge) {
    if (n.parentX === undefined || n.parentY === undefined) return;
    const { LEFTIST_METRICS, getEmptySlotPointerY } = leftist;
    const pScale = pNode ? pNode.scale : 1;
    const hw = LEFTIST_METRICS.structW / 2;
    const hh = (LEFTIST_METRICS.structH / 2) * pScale;
    const gap = LEFTIST_METRICS.structCellGap;
    const ptrW = LEFTIST_METRICS.structPtrW;
    const wW = LEFTIST_METRICS.structWeightW;

    const leftCellCenterX = -hw + ptrW + gap + wW + gap + ptrW / 2;
    const rightCellCenterX = leftCellCenterX + ptrW + gap;
    const cellXOffset = (n.side === 'L' ? leftCellCenterX : rightCellCenterX) * pScale;

    const x1 = n.parentX + cellXOffset;
    const y1 = n.parentY;
    const x2 = n.x;
    const y2 = n.isEmptySlot
      ? getEmptySlotPointerY(n.y, n.scale) - (LEFTIST_METRICS.structH / 2) * n.scale - 3
      : n.y - (LEFTIST_METRICS.structH / 2) * n.scale - 3;

    const exitY = y1 + (2 * hh) / 3 + 8 * pScale;
    const useVerticalExit = y2 > exitY + 12;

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
      lineWidth: isPathEdge ? 3.6 : 2.5,
      head: 12,
      alpha: edgeAlpha
    });

    dots.push({
      x: x1,
      y: y1,
      r: 4.2 * pScale,
      color: isPathEdge ? theme.PATH_EDGE : n.inactive ? theme.TEXT_MUTED : theme.PTR_BLUE,
      alpha: edgeAlpha
    });
  }

  const LeftistSceneCompiler = {
    handlesInterpolation: true,

    compile(ctx) {
      const { LEFTIST_METRICS, levelHeight, topOffset } = leftist;
      const { snapA, snapB, t, theme, viewOpts, hoveredRecordId, dimGroupIds } = ctx;
      const structView = Boolean(viewOpts?.structView);
      const showNulls = viewOpts?.showNulls !== false;

      const guides = [];
      const backConnectors = [];
      const records = [];
      const pointers = [];
      const connectors = [];
      const dots = [];
      const overlays = [];

      const hasAnyRoots =
        Boolean(snapA?.state?.roots?.length) || Boolean(snapB?.state?.roots?.length);

      if (!snapA || !hasAnyRoots) {
        if (structView) {
          pointers.push({
            id: 'ptr:root',
            label: 'root',
            labelPosition: 'left',
            labelColor: theme.TEXT_DARK,
            labelFont: '600 15px "Consolas", monospace',
            x: -LEFTIST_METRICS.structPtrW / 2,
            y: 70 - LEFTIST_METRICS.structH / 2,
            w: LEFTIST_METRICS.structPtrW,
            h: LEFTIST_METRICS.structH,
            fill: theme.NODE_PTR_BG,
            dotColor: theme.PTR_BLUE,
            dotR: 4.2,
            alpha: 1
          });
        }
        return { guides, backConnectors, records, pointers, connectors, dots, overlays };
      }

      const refSnap = snapB ? (t > 0.5 ? snapB : snapA) : snapA;
      const refMeta = refSnap.meta || {};
      const pathIds = refMeta.pathIds || [];
      const pathEdgeSet = new Set();
      for (let i = 0; i < pathIds.length - 1; i++) {
        pathEdgeSet.add(`${pathIds[i]}->${pathIds[i + 1]}`);
      }
      const violationNull = refMeta.violationNull || null;

      const nodesToDraw = snapB ? interpolateForest(snapA, snapB, t) : flattenForest(snapA);

      if (nodesToDraw.length > 0) {
        let maxDepth = 0;
        nodesToDraw.forEach(n => {
          if (n.depth > maxDepth) maxDepth = n.depth;
        });
        const lvlH = levelHeight(structView);
        const topOff = topOffset(structView);
        for (let d = 0; d <= maxDepth; d++) {
          guides.push({ y: d * lvlH + topOff, label: `L${d}` });
        }
      }

      const nodeMap = new Map(nodesToDraw.map(n => [n.id, n]));

      const getEffectiveAlpha = n => {
        let a = n.alpha * (n.outsideCall ? 0.25 : 1);
        if (dimGroupIds && !dimGroupIds.has(n.id)) {
          a *= 0.35;
        }
        return a;
      };

      if (structView) {
        const rootNodes = nodesToDraw
          .filter(n => n.parentId === null && !n.isEmptySlot)
          .sort((a, b) => a.x - b.x);

        if (rootNodes.length === 0 && nodesToDraw.length === 0) {
          pointers.push({
            id: 'ptr:root',
            label: 'root',
            labelPosition: 'left',
            labelColor: theme.TEXT_DARK,
            labelFont: '600 15px "Consolas", monospace',
            x: -LEFTIST_METRICS.structPtrW / 2,
            y: 70 - LEFTIST_METRICS.structH / 2,
            w: LEFTIST_METRICS.structPtrW,
            h: LEFTIST_METRICS.structH,
            fill: theme.NODE_PTR_BG,
            dotColor: theme.PTR_BLUE,
            dotR: 4.2,
            alpha: 1
          });
        } else {
          rootNodes.forEach((rn, i) => {
            const label =
              rootNodes.length === 1 ? rn.slotLabel || 'root' : rn.slotLabel || `H${i + 1}`;
            const rx = rn.x;
            const ry = rn.y - (LEFTIST_METRICS.structH / 2) * rn.scale - 58;
            const rootAlpha = getEffectiveAlpha(rn);
            const boxFill = rn.inactive ? theme.INACTIVE_FILL : theme.NODE_PTR_BG;
            const arrowCol = rn.inactive ? theme.INACTIVE_EDGE : theme.PTR_BLUE;
            const dotCol = rn.inactive ? theme.TEXT_MUTED : theme.PTR_BLUE;
            const labelCol = rn.inactive ? theme.TEXT_MUTED : theme.TEXT_DARK;

            pointers.push({
              id: `ptr:root:${rn.id}`,
              label,
              labelPosition: 'left',
              labelColor: labelCol,
              labelFont: '600 15px "Consolas", monospace',
              x: rx - LEFTIST_METRICS.structPtrW / 2,
              y: ry - LEFTIST_METRICS.structH / 2,
              w: LEFTIST_METRICS.structPtrW,
              h: LEFTIST_METRICS.structH,
              fill: boxFill,
              showDot: false,
              alpha: rootAlpha
            });

            connectors.push({
              id: `ptr:arrow:${rn.id}`,
              route: 'straight',
              x1: rx,
              y1: ry,
              x2: rn.x,
              y2: rn.y - (LEFTIST_METRICS.structH / 2) * rn.scale - 3,
              color: arrowCol,
              alpha: rootAlpha,
              lineWidth: 2.5,
              head: 13
            });

            dots.push({
              x: rx,
              y: ry,
              r: 4.2,
              color: dotCol,
              alpha: rootAlpha
            });
          });
        }

        nodesToDraw.forEach(n => {
          const alpha = getEffectiveAlpha(n);
          const isHovered = hoveredRecordId === `node:${n.id}`;
          records.push(
            compileStructNodeRecord(n, theme, showNulls, isHovered, alpha, connectors, dots, overlays, violationNull)
          );
          if (n.isSwapping) {
            connectors.push({
              id: `swap:${n.id}`,
              route: 'doubleQuadArc',
              cx: n.x,
              cy: n.y,
              halfH: 20 * (n.scale ?? 1),
              offsetY: 22 * (n.scale ?? 1),
              span: 38 * (n.scale ?? 1),
              color: theme.RED,
              lineWidth: 3,
              alpha
            });
          }
        });

        nodesToDraw.forEach(n => {
          if (n.parentX === undefined) return;
          const pNode = nodeMap.get(n.parentId);
          const edgeAlpha = pNode
            ? Math.min(getEffectiveAlpha(n), getEffectiveAlpha(pNode))
            : getEffectiveAlpha(n);
          const isPathEdge = pathEdgeSet.has(`${n.parentId}->${n.id}`);
          const col = isPathEdge
            ? theme.PATH_EDGE
            : n.inactive
              ? theme.INACTIVE_EDGE
              : theme.PTR_BLUE;
          compileStructEdge(n, pNode, col, edgeAlpha, theme, connectors, dots, isPathEdge);
        });
      } else {
        const r = LEFTIST_METRICS.nodeRadius;

        nodesToDraw.forEach(n => {
          if (n.parentX === undefined) return;
          const pNode = nodeMap.get(n.parentId);
          const dx = n.x - n.parentX;
          const dy = n.y - n.parentY;
          const len = Math.hypot(dx, dy);
          const rStart = r * (pNode ? pNode.scale : 1);
          const rEnd = r * n.scale;
          if (len <= rStart + rEnd) return;

          const ux = dx / len;
          const uy = dy / len;
          const edgeAlpha = pNode
            ? Math.min(getEffectiveAlpha(n), getEffectiveAlpha(pNode))
            : getEffectiveAlpha(n);
          const isPathEdge = pathEdgeSet.has(`${n.parentId}->${n.id}`);

          backConnectors.push({
            id: `edge:${n.parentId}->${n.id}`,
            route: 'line',
            x1: n.parentX + ux * rStart,
            y1: n.parentY + uy * rStart,
            x2: n.x - ux * rEnd,
            y2: n.y - uy * rEnd,
            color: isPathEdge
              ? theme.PATH_EDGE
              : n.inactive
                ? theme.INACTIVE_EDGE
                : theme.PTR_BLUE,
            lineWidth: isPathEdge ? 4.5 : 2.5,
            alpha: edgeAlpha
          });
        });

        nodesToDraw.forEach(n => {
          if (n.isEmptySlot) return;
          const baseAlpha = getEffectiveAlpha(n);

          const compileCircleChildMarker = (side, unassigned) => {
            const dir = side === 'L' ? -1 : 1;
            const isViolationNull = Boolean(
              violationNull && violationNull.nodeId === n.id && violationNull.side === side
            );
            const spread = unassigned || isViolationNull ? 12 : 8;
            const drop = unassigned ? 20 : isViolationNull ? 21 : 15;
            const x1 = n.x + r * 0.5 * dir;
            const y1 = n.y + r * 0.8;
            const x2 = n.x + (r + spread) * dir;
            const y2 = n.y + r + drop;
            const col = isViolationNull
              ? theme.DELETE
              : n.inactive
                ? theme.INACTIVE_EDGE
                : theme.PTR_BLUE;

            if (unassigned) {
              backConnectors.push({
                id: `unassigned:${n.id}:${side}`,
                route: 'line',
                dashed: true,
                x1,
                y1,
                x2,
                y2,
                color: col,
                lineWidth: 2.5,
                alpha: baseAlpha
              });
            } else if (isViolationNull) {
              backConnectors.push({
                id: `violation-null:${n.id}:${side}`,
                route: 'nullTick',
                x1,
                y1,
                x2,
                y2,
                perpSize: 8,
                color: theme.DELETE,
                lineWidth: 3.2,
                alpha: baseAlpha
              });
              overlays.push({
                id: `pill:violation:${n.id}`,
                kind: 'pill',
                x: x2,
                y: y2 + 13,
                text: 'null (w=0)',
                bg: theme.EMPTY_FILL,
                borderColor: theme.DELETE,
                textColor: theme.DELETE,
                font: '700 10px "Segoe UI", Arial, sans-serif',
                alpha: baseAlpha
              });
            } else if (showNulls) {
              backConnectors.push({
                id: `null:${n.id}:${side}`,
                route: 'nullTick',
                x1,
                y1,
                x2,
                y2,
                perpSize: 6,
                color: col,
                lineWidth: 2.5,
                alpha: baseAlpha
              });
            }
          };

          if (!n.hasLeft) compileCircleChildMarker('L', n.unassignedLeft);
          if (!n.hasRight) compileCircleChildMarker('R', n.unassignedRight);
        });

        nodesToDraw.forEach(n => {
          const alpha = getEffectiveAlpha(n);
          const isHovered = hoveredRecordId === `node:${n.id}`;
          records.push(compileCircleNodeRecord(n, theme, isHovered, alpha));
          if (n.isSwapping) {
            connectors.push({
              id: `swap:${n.id}`,
              route: 'doubleQuadArc',
              cx: n.x,
              cy: n.y,
              halfH: 28 * (n.scale ?? 1),
              offsetY: 20 * (n.scale ?? 1),
              span: 30 * (n.scale ?? 1),
              color: theme.RED,
              lineWidth: 3,
              alpha
            });
          }
        });
      }

      return { guides, backConnectors, records, pointers, connectors, dots, overlays };
    }
  };

  leftist.LeftistSceneCompiler = LeftistSceneCompiler;
})(globalThis);

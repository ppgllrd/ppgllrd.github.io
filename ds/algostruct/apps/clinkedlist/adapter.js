(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.clinkedlist = domains.clinkedlist || {});
  const { VISUAL, resolvePointerState } = domain;

  function valueFontSize(str) {
    if (str.length <= 2) return 28;
    if (str.length === 3) return 21;
    if (str.length === 4) return 17;
    return 13;
  }

  function getRefColor(theme, isRed, isGreen, isDangling = false, defaultColor = theme.PTR_BLUE) {
    if (isRed) return theme.RED;
    if (isGreen) return theme.GREEN;
    if (isDangling) return theme.DANGLING;
    return defaultColor;
  }

  function hasActiveFlash(s) {
    if (!s) return false;
    if (
      s.flashPFirst ||
      s.flashPLast ||
      s.flashSize ||
      s.flashPNext !== undefined ||
      s.flashPNodeCross ||
      s.flashAuxCross
    ) {
      return true;
    }
    if ((s.flashPtrs && s.flashPtrs.length > 0) || (s.flashPtrCross && s.flashPtrCross.length > 0)) {
      return true;
    }
    return (s.nodes || []).some(n => n.flashNew || n.flashPNext || n.flashElement || n.flashNodeCross);
  }

  function interp(A, B, t) {
    const cell = VISUAL.node.cell;
    const lerp = (x, y) => x + (y - x) * t;
    const nodeMap = s => new Map((s.nodes || []).map(n => [n.id, n]));
    const nodeTip = (s, id, mode = 'middle') => {
      const n = nodeMap(s).get(id);
      if (!n) return null;
      return {
        x: n.x,
        y: mode === 'corner' ? n.y : (mode === 'last' ? n.y + cell * VISUAL.struct.lastArrowTargetYFactor : n.y + cell / 2)
      };
    };
    const explicitTip = (o, kind) => {
      if (!o) return null;
      if (kind === 'first' && o.firstTargetX !== undefined && o.firstTargetY !== undefined) {
        return { x: o.firstTargetX, y: o.firstTargetY };
      }
      if (kind === 'last' && o.lastTargetX !== undefined && o.lastTargetY !== undefined) {
        return { x: o.lastTargetX, y: o.lastTargetY };
      }
      if (o.targetX !== undefined && o.targetY !== undefined) {
        return { x: o.targetX, y: o.targetY };
      }
      return null;
    };
    const pointerTip = (s, p, mode = 'corner') => {
      if (!p) return null;
      return nodeTip(s, p.target, mode) || explicitTip(p);
    };
    const interpolateTip = (ta, tb, prefix = 'tip') => {
      if (ta && tb) {
        return {
          [prefix + 'X']: lerp(ta.x, tb.x),
          [prefix + 'Y']: lerp(ta.y, tb.y)
        };
      }
      return {};
    };

    const interpolateNull = core.shouldInterpolateNullPointerArrows();
    const ma = new Map((A.nodes || []).map(n => [n.id, n]));
    const mb = new Map((B.nodes || []).map(n => [n.id, n]));
    const ids = new Set([...ma.keys(), ...mb.keys()]);
    const nodes = [];

    ids.forEach(id => {
      const a = ma.get(id);
      const b = mb.get(id);
      if (a && b) {
        let tipA = nodeTip(A, a.next, 'middle');
        let tipB = nodeTip(B, b.next, 'middle');
        const nextStateB = resolvePointerState(b.nextState, b.next);
        if (!tipA && tipB && (a.next === null || a.next === undefined)) {
          tipA = { x: a.x + cell + cell / 2, y: a.y + cell / 2 };
        } else if (tipA && !tipB && (b.next === null || b.next === undefined) && nextStateB !== 'uninitialized' && interpolateNull && t < 0.96) {
          tipB = { x: b.x + cell + cell / 2, y: b.y + cell / 2 };
        }
        const linkTip = interpolateTip(tipA, tipB);
        const dA = a.detourAmount ?? (a.detourNext ? 1 : 0);
        const dB = b.detourAmount ?? (b.detourNext ? 1 : 0);
        nodes.push({
          ...b,
          x: lerp(a.x, b.x),
          y: lerp(a.y, b.y),
          ...linkTip,
          alpha: 1,
          detourAmount:
            a.detourAmount !== undefined || b.detourAmount !== undefined
              ? dA + (dB - dA) * t
              : b.detourAmount
        });
      } else if (b && !a) {
        nodes.push({ ...b, alpha: Math.min(1, t * 1.6) });
      } else if (a && !b && t < 0.85) {
        nodes.push({ ...a, deleted: true, alpha: Math.max(0, 1 - t * 1.15) });
      }
    });

    let pnode = null;
    if (A.pnode && B.pnode) {
      let tipA = pointerTip(A, A.pnode, 'middle');
      let tipB = pointerTip(B, B.pnode, 'middle');
      const pnodeStateB = resolvePointerState(B.pnode.state, B.pnode.target);
      if (!tipA && tipB && (A.pnode.target === null || A.pnode.target === undefined)) {
        tipA = { x: A.pnode.x + VISUAL.pointerBox.centerX, y: A.pnode.y + VISUAL.pointerBox.centerY };
      } else if (tipA && !tipB && (B.pnode.target === null || B.pnode.target === undefined) && pnodeStateB !== 'uninitialized' && interpolateNull && t < 0.96) {
        tipB = { x: B.pnode.x + VISUAL.pointerBox.centerX, y: B.pnode.y + VISUAL.pointerBox.centerY };
      }
      const pnodeTip = interpolateTip(tipA, tipB);
      pnode = {
        ...B.pnode,
        x: lerp(A.pnode.x, B.pnode.x),
        y: lerp(A.pnode.y, B.pnode.y),
        alpha: 1,
        ...pnodeTip
      };
    } else if (B.pnode) {
      pnode = { ...B.pnode, alpha: Math.min(1, t * 1.6) };
    } else if (A.pnode && t < 0.85) {
      pnode = { ...A.pnode, alpha: Math.max(0, 1 - t * 1.4) };
    }

    let ptrs = null;
    if (A.ptrs || B.ptrs) {
      const pa = new Map((A.ptrs || []).map(p => [p.label, p]));
      const pb = new Map((B.ptrs || []).map(p => [p.label, p]));
      ptrs = [];
      new Set([...pa.keys(), ...pb.keys()]).forEach(label => {
        const a = pa.get(label);
        const b = pb.get(label);
        if (a && b) {
          let tipA = pointerTip(A, a, 'corner');
          let tipB = pointerTip(B, b, 'corner');
          const ptrStateB = resolvePointerState(b.state, b.target, b.targetX !== undefined && b.targetY !== undefined);
          if (!tipA && tipB && (a.target === null || a.target === undefined)) {
            tipA = { x: a.x + VISUAL.pointerBox.centerX, y: a.y + VISUAL.pointerBox.centerY };
          } else if (tipA && !tipB && (b.target === null || b.target === undefined) && ptrStateB !== 'uninitialized' && interpolateNull && t < 0.96) {
            tipB = { x: b.x + VISUAL.pointerBox.centerX, y: b.y + VISUAL.pointerBox.centerY };
          }
          const tip = interpolateTip(tipA, tipB);
          ptrs.push({ ...b, x: lerp(a.x, b.x), y: lerp(a.y, b.y), alpha: 1, ...tip });
        } else if (b) {
          ptrs.push({ ...b, alpha: Math.min(1, t * 1.6) });
        } else if (a && t < 0.85) {
          ptrs.push({ ...a, alpha: Math.max(0, 1 - t * 1.4) });
        }
      });
    }

    const sx = VISUAL.struct.x + VISUAL.struct.fieldWidth / 2;
    const syFirst = VISUAL.struct.y + cell / 2;
    const syLast = VISUAL.struct.y + cell + cell / 2;

    let fTipA = nodeTip(A, A.firstId, 'middle') || explicitTip(A, 'first');
    let fTipB = nodeTip(B, B.firstId, 'middle') || explicitTip(B, 'first');
    const firstStateB = resolvePointerState(B.firstState, B.firstId, B.firstTargetX !== undefined && B.firstTargetY !== undefined);
    if (!fTipA && fTipB && (A.firstId === null || A.firstId === undefined)) fTipA = { x: sx, y: syFirst };
    else if (fTipA && !fTipB && (B.firstId === null || B.firstId === undefined) && firstStateB !== 'uninitialized' && interpolateNull && t < 0.96) fTipB = { x: sx, y: syFirst };
    const pFirstTip = interpolateTip(fTipA, fTipB, 'firstTip');

    let lTipA = nodeTip(A, A.lastId, 'last') || explicitTip(A, 'last');
    let lTipB = nodeTip(B, B.lastId, 'last') || explicitTip(B, 'last');
    const lastStateB = resolvePointerState(B.lastState, B.lastId, B.lastTargetX !== undefined && B.lastTargetY !== undefined);
    if (!lTipA && lTipB && (A.lastId === null || A.lastId === undefined)) lTipA = { x: sx, y: syLast };
    else if (lTipA && !lTipB && (B.lastId === null || B.lastId === undefined) && lastStateB !== 'uninitialized' && interpolateNull && t < 0.96) lTipB = { x: sx, y: syLast };
    const pLastTip = interpolateTip(lTipA, lTipB, 'lastTip');

    const pfA = A.pFirstDetourAmount ?? (A.detourPFirst ? 1 : 0);
    const pfB = B.pFirstDetourAmount ?? (B.detourPFirst ? 1 : 0);
    const pFirstDetourAmount =
      A.pFirstDetourAmount !== undefined || B.pFirstDetourAmount !== undefined
        ? pfA + (pfB - pfA) * t
        : B.pFirstDetourAmount;

    return {
      ...B,
      nodes,
      pnode,
      ptrs,
      ...pFirstTip,
      ...pLastTip,
      pFirstDetourAmount
    };
  }

  const CLinkedListSceneCompiler = {
    handlesInterpolation: true,

    compile(ctx) {
      const { snapA, snapB, t, theme, hoveredRecordId } = ctx;
      const records = [];
      const pointers = [];
      const connectors = [];
      const dots = [];
      const overlays = [];

      if (!snapA) {
        return {
          records,
          pointers,
          connectors,
          dots,
          overlays,
          animated: false,
          bounds: domain.CLinkedListLayout.getBounds(null)
        };
      }

      const a = snapA.resolved.scene;
      const b = snapB?.resolved?.scene || null;
      const s = b ? interp(a, b, t) : a;

      const cell = VISUAL.node.cell;
      const nodeW = VISUAL.node.width;
      const sx = VISUAL.struct.x;
      const sy = VISUAL.struct.y;
      const sw = VISUAL.struct.fieldWidth;
      const rowH = cell * VISUAL.struct.rowHeightFactor;
      const nodeById = id => (id == null ? undefined : (s.nodes || []).find(n => n.id === id));

      // 1. `p_list` pointer box + arrow to struct
      const pListCol = getRefColor(theme, false, s.greenPList, false, theme.HANDLE_ARROW);
      const listBoxX = sx - VISUAL.struct.listPointerBoxOffsetX;
      const listBoxY = sy - VISUAL.struct.listPointerBoxOffsetY;

      pointers.push({
        id: 'ptr:p_list',
        label: 'p_list',
        labelPosition: 'left',
        labelOffsetX: (sx - VISUAL.struct.listLabelOffsetX) - listBoxX,
        labelOffsetY: (sy - VISUAL.struct.listLabelOffsetY) - listBoxY,
        labelBaseline: 'alphabetic',
        labelFont: VISUAL.fonts.structLabel,
        labelColor: theme.TEXT_DARK,
        x: listBoxX,
        y: listBoxY,
        w: sw,
        h: cell,
        fill: theme.HANDLE_BG,
        radius: 7,
        dotColor: pListCol,
        dotR: VISUAL.struct.pointerDotRadius
      });

      connectors.push({
        id: 'ptr:p_list:arrow',
        route: 'straight',
        x1: sx - VISUAL.struct.listPointerDotOffsetX,
        y1: sy - VISUAL.struct.listPointerDotOffsetY,
        x2: sx,
        y2: sy + VISUAL.struct.listPointerArrowTargetYOffset,
        color: pListCol,
        lineWidth: VISUAL.stroke.normalWidth,
        head: VISUAL.stroke.arrowHeadLength
      });

      // 2. C struct (`p_first`, `p_last`, `size`)
      const firstNode = nodeById(s.firstId);
      const hasFirstCoords = s.firstTargetX !== undefined && s.firstTargetY !== undefined;
      const firstState = resolvePointerState(s.firstState, s.firstId, hasFirstCoords);
      const isFirstDangling =
        Boolean(s.firstDangling) ||
        (s.firstId !== null && s.firstId !== undefined && !firstNode && hasFirstCoords);
      const firstCol = getRefColor(theme, s.redPFirst, s.greenPFirst, isFirstDangling);

      const lastNode = nodeById(s.lastId);
      const hasLastCoords = s.lastTargetX !== undefined && s.lastTargetY !== undefined;
      const lastState = resolvePointerState(s.lastState, s.lastId, hasLastCoords);
      const isLastDangling =
        Boolean(s.lastDangling) ||
        (s.lastId !== null && s.lastId !== undefined && !lastNode && hasLastCoords);
      const lastCol = getRefColor(theme, s.redPLast || s.markPLastArrow, s.greenPLast, isLastDangling);

      const structRows = [
        { key: 'first', label: 'p_first', bg: theme.NODE_PTR_BG, state: firstState, col: firstCol },
        { key: 'last', label: 'p_last', bg: theme.NODE_PTR_BG, state: lastState, col: lastCol },
        { key: 'size', label: 'size', bg: theme.NODE_VAL_BG, val: s.size }
      ];

      structRows.forEach((row, idx) => {
        const yy = sy + idx * cell;
        const cellSpec = {
          offsetX: 0,
          w: sw,
          h: rowH,
          radius: 7,
          fill: row.bg
        };
        if (row.key === 'size') {
          cellSpec.text = String(row.val);
          cellSpec.textColor = theme.VAL_TEXT;
          cellSpec.font = '700 30px "Segoe UI", Arial, sans-serif';
          cellSpec.textOffsetY = (cell - rowH) / 2 + VISUAL.node.valueBaselineCorrection - 1;
        }
        records.push({
          id: `struct:${row.key}`,
          x: sx,
          y: yy,
          w: sw,
          h: rowH,
          shape: 'cells',
          interactive: false,
          leftLabel: {
            text: row.label,
            offsetX: -VISUAL.struct.labelOffsetX,
            offsetY: cell / 2,
            font: VISUAL.fonts.structLabel,
            color: theme.TEXT_DARK
          },
          cells: [cellSpec]
        });

        if (row.key !== 'size' && row.state !== 'uninitialized') {
          dots.push({
            x: sx + sw / 2,
            y: yy + cell / 2,
            r: VISUAL.struct.pointerDotRadius,
            color: row.col,
            alpha: 1
          });
        }
      });

      // 3. List nodes `[e | p_next]`
      for (const n of s.nodes || []) {
        const alpha = n.alpha !== undefined ? n.alpha : 1;
        const recId = `node:${n.id}`;
        const isHovered = hoveredRecordId === recId;
        const str = String(n.e);
        const fontSize = valueFontSize(str);
        const nextNode = n.next !== null && n.next !== undefined ? nodeById(n.next) : undefined;
        const nextStr =
          n.nextState === 'uninitialized'
            ? 'uninitialized'
            : nextNode
              ? String(nextNode.e)
              : 'NULL';
        const idxStr = n.index !== undefined ? String(n.index) : '-';

        records.push({
          id: recId,
          entityId: n.id,
          payload: n,
          x: n.x,
          y: n.y,
          w: nodeW,
          h: cell,
          shape: 'cells',
          alpha,
          interactive: true,
          ringColor: isHovered ? theme.RING_FOCUS : null,
          tooltip: {
            text: `Index: ${idxStr} | Value: ${n.e} | p_next -> ${nextStr}`,
            color: theme.PTR_BLUE,
            anchorY: n.y - 18
          },
          headerLabel:
            n.index !== undefined
              ? {
                  text: String(n.index),
                  offsetX: cell - VISUAL.node.indexLabelOffsetX,
                  offsetY: -VISUAL.node.indexLabelOffsetY,
                  font: VISUAL.fonts.index,
                  color: theme.TEXT_DARK,
                  align: 'center',
                  baseline: 'alphabetic'
                }
              : undefined,
          cells: [
            {
              offsetX: 0,
              w: cell - cell * 0.02,
              h: cell,
              radius: 7,
              fill: theme.NODE_VAL_BG,
              text: str,
              textColor: theme.VAL_TEXT,
              font: `700 ${fontSize}px "Segoe UI", Arial, sans-serif`,
              textOffsetY: VISUAL.node.valueBaselineCorrection - 1
            },
            {
              offsetX: cell + cell * 0.02,
              w: cell,
              h: cell,
              radius: 7,
              fill: theme.NODE_PTR_BG
            }
          ]
        });

        const nextState = resolvePointerState(n.nextState, n.next);
        const isRedNext = (s.redPNext || []).includes(n.id);
        const isGreenNext = (s.greenPNext || []).includes(n.id);
        const nextCol = getRefColor(theme, isRedNext, isGreenNext, false);

        if (nextState !== 'uninitialized') {
          dots.push({
            x: n.x + cell + cell / 2,
            y: n.y + cell / 2,
            r: VISUAL.node.pointerDotRadius,
            color: nextCol,
            alpha
          });
        }

        if (!(n.next === null || n.next === undefined) || n.tipX !== undefined) {
          const tx = n.tipX ?? (nextNode ? nextNode.x : undefined);
          const ty = n.tipY ?? (nextNode ? nextNode.y + cell / 2 : undefined);
          if (tx !== undefined && ty !== undefined) {
            const px = n.x + cell + cell / 2;
            const py = n.y + cell / 2;
            const amount = n.detourAmount ?? (n.detourNext ? 1 : 0);

            if (amount > VISUAL.stroke.detourThreshold) {
              connectors.push({
                id: `node:${n.id}:next`,
                route: 'detour',
                x1: px,
                y1: py,
                x2: tx,
                y2: ty,
                amount,
                offset: VISUAL.stroke.detourOffset,
                color: nextCol,
                lineWidth: VISUAL.stroke.normalWidth,
                head: VISUAL.stroke.arrowHeadLength,
                alpha
              });
            } else {
              connectors.push({
                id: `node:${n.id}:next`,
                route: 'straight',
                x1: px,
                y1: py,
                x2: tx,
                y2: ty,
                color: nextCol,
                lineWidth: VISUAL.stroke.normalWidth,
                head: VISUAL.stroke.arrowHeadLength,
                alpha
              });
            }
          }
        }
      }

      // 4. `p_first` arrow
      const firstX = s.firstTipX ?? (firstNode ? firstNode.x : s.firstTargetX);
      const firstY = s.firstTipY ?? (firstNode ? firstNode.y + cell / 2 : s.firstTargetY);
      if (firstX !== undefined && firstY !== undefined) {
        const firstAmount = s.pFirstDetourAmount ?? (s.detourPFirst ? 1 : 0);
        const firstArrowDangling =
          Boolean(s.firstDangling) ||
          (s.firstId !== null && s.firstId !== undefined && !firstNode);
        const firstArrowCol = getRefColor(theme, s.redPFirst, s.greenPFirst, firstArrowDangling);

        if (firstAmount > VISUAL.stroke.detourThreshold) {
          connectors.push({
            id: 'struct:first:arrow',
            route: 'detour',
            x1: sx + sw / 2,
            y1: sy + cell / 2,
            x2: firstX,
            y2: firstY,
            amount: firstAmount,
            offset: VISUAL.stroke.detourOffset,
            color: firstArrowCol,
            lineWidth: VISUAL.stroke.normalWidth,
            head: VISUAL.stroke.arrowHeadLength
          });
        } else {
          connectors.push({
            id: 'struct:first:arrow',
            route: 'straight',
            x1: sx + sw / 2,
            y1: sy + cell / 2,
            x2: firstX,
            y2: firstY,
            color: firstArrowCol,
            lineWidth: VISUAL.stroke.normalWidth,
            head: VISUAL.stroke.arrowHeadLength,
            dashed: firstArrowDangling
          });
        }
      }

      // 5. `p_last` arrow (straight or polyline arc)
      const lastX = s.lastTipX ?? (lastNode ? lastNode.x : s.lastTargetX);
      const lastY =
        s.lastTipY ??
        (lastNode ? lastNode.y + cell * VISUAL.struct.lastArrowTargetYFactor : s.lastTargetY);
      if (lastX !== undefined && lastY !== undefined) {
        const lastArrowDangling =
          Boolean(s.lastDangling) ||
          (s.lastId !== null && s.lastId !== undefined && !lastNode);
        const lastArrowCol = getRefColor(
          theme,
          s.redPLast || s.markPLastArrow,
          s.greenPLast,
          lastArrowDangling
        );
        const useStraightLast =
          ((s.nodes && s.nodes.length === 1) ||
            s.straightPLastArrow ||
            s.lastId === null ||
            s.lastId === undefined) &&
          !s.keepCurvedPLastArrow;
        const lx1 = sx + sw / 2;
        const ly1 = sy + cell + cell / 2;
        const cornerX = lastX - VISUAL.stroke.lastArrowHorizontalOffset;

        if (useStraightLast || cornerX <= lx1) {
          connectors.push({
            id: 'struct:last:arrow',
            route: 'straight',
            x1: lx1,
            y1: ly1,
            x2: lastX,
            y2: lastY,
            color: lastArrowCol,
            lineWidth: VISUAL.stroke.normalWidth,
            head: VISUAL.stroke.arrowHeadLength,
            dashed: lastArrowDangling
          });
        } else {
          connectors.push({
            id: 'struct:last:arrow',
            route: 'polyline',
            points: [
              { x: lx1, y: ly1 },
              { x: cornerX, y: ly1 },
              { x: lastX, y: lastY }
            ],
            showHead: true,
            color: lastArrowCol,
            lineWidth: VISUAL.stroke.normalWidth,
            head: VISUAL.stroke.arrowHeadLength,
            dashed: lastArrowDangling
          });
        }
      }

      // 6. `p_node` temporary pointer box + arrow
      if (s.pnode) {
        const p = s.pnode;
        const pAlpha = p.alpha !== undefined ? p.alpha : 1;
        const pState = resolvePointerState(p.state, p.target);
        const pCol = getRefColor(theme, s.redPNode, s.greenPNode, false);

        pointers.push({
          id: 'ptr:p_node',
          label: p.label || 'p_node',
          labelPosition: 'left',
          labelOffsetX: -VISUAL.pointerBox.labelOffsetX,
          labelOffsetY: VISUAL.pointerBox.labelBaselineOffsetY,
          labelBaseline: 'alphabetic',
          labelFont: VISUAL.fonts.pointerLabel,
          labelColor: theme.TEXT_DARK,
          x: p.x,
          y: p.y,
          w: VISUAL.pointerBox.width,
          h: VISUAL.pointerBox.height,
          fill: theme.NODE_PTR_BG,
          radius: 7,
          alpha: pAlpha,
          showDot: pState !== 'uninitialized',
          dotColor: pCol,
          dotR: VISUAL.pointerBox.dotRadius
        });

        const tNode = nodeById(p.target);
        const tx = p.tipX ?? (tNode ? tNode.x : undefined);
        const ty = p.tipY ?? (tNode ? tNode.y + cell / 2 : undefined);
        if (tx !== undefined && ty !== undefined) {
          connectors.push({
            id: 'ptr:p_node:arrow',
            route: 'straight',
            x1: p.x + VISUAL.pointerBox.centerX,
            y1: p.y + VISUAL.pointerBox.centerY,
            x2: tx,
            y2: ty,
            color: pCol,
            lineWidth: VISUAL.stroke.normalWidth,
            head: VISUAL.stroke.arrowHeadLength,
            alpha: pAlpha
          });
        }
      }

      // 7. Auxiliary traversal pointers (`p_previous`, `p_current`, `p_delete`)
      for (const p of s.ptrs || []) {
        const pAlpha = p.alpha !== undefined ? p.alpha : 1;
        const tNode = nodeById(p.target);
        const hasExplicitCoords = p.targetX !== undefined && p.targetY !== undefined;
        const isDangling =
          Boolean(p.dangling) ||
          (p.target !== null && p.target !== undefined && !tNode && hasExplicitCoords);
        const isRed = (s.redPtrs || []).includes(p.label);
        const isGreen = (s.greenPtrs || []).includes(p.label);
        const col = getRefColor(theme, isRed, isGreen, isDangling);
        const ptrState = resolvePointerState(p.state, p.target, hasExplicitCoords);

        pointers.push({
          id: `ptr:${p.label}`,
          label: p.label,
          labelPosition: 'top',
          labelOffsetX: VISUAL.pointerBox.centerX,
          labelOffsetY: -VISUAL.pointerBox.auxLabelYOffset,
          labelBaseline: 'alphabetic',
          labelFont: VISUAL.fonts.auxPointerLabel,
          labelColor: theme.TEXT_DARK,
          x: p.x,
          y: p.y,
          w: VISUAL.pointerBox.width,
          h: VISUAL.pointerBox.height,
          fill: theme.NODE_PTR_BG,
          radius: 7,
          alpha: pAlpha,
          showDot: ptrState !== 'uninitialized',
          dotColor: col,
          dotR: VISUAL.pointerBox.dotRadius
        });

        const tx = p.tipX ?? (tNode ? tNode.x : p.targetX);
        const ty = p.tipY ?? (tNode ? tNode.y : p.targetY);
        if (tx !== undefined && ty !== undefined) {
          connectors.push({
            id: `ptr:${p.label}:arrow`,
            route: 'straight',
            x1: p.x + VISUAL.pointerBox.centerX,
            y1: p.y + VISUAL.pointerBox.centerY,
            x2: tx,
            y2: ty,
            color: col,
            lineWidth: VISUAL.stroke.normalWidth,
            head: VISUAL.stroke.arrowHeadLength,
            dashed: isDangling,
            alpha: pAlpha
          });
        }
      }

      // 8. Flashes & crosses
      if (s.flashPFirst) {
        overlays.push({
          id: 'flash:struct:first',
          kind: 'circleFlash',
          x: sx + sw / 2,
          y: sy + cell / 2,
          r: VISUAL.overlay.structFlashRadius
        });
      }
      if (s.flashPLast) {
        overlays.push({
          id: 'flash:struct:last',
          kind: 'circleFlash',
          x: sx + sw / 2,
          y: sy + cell + cell / 2,
          r: VISUAL.overlay.structFlashRadius
        });
      }
      if (s.flashSize) {
        overlays.push({
          id: 'flash:struct:size',
          kind: 'circleFlash',
          x: sx + sw / 2,
          y: sy + 2 * cell + cell / 2,
          r: VISUAL.overlay.structFlashRadius
        });
      }

      for (const n of s.nodes || []) {
        if (n.flashNew) {
          overlays.push({
            id: `flash:new:${n.id}`,
            kind: 'boxFlash',
            x: n.x - VISUAL.node.flashPadding,
            y: n.y - VISUAL.node.flashPadding,
            w: nodeW + VISUAL.overlay.nodeFlashExpansion,
            h: cell + VISUAL.overlay.nodeFlashExpansion
          });
        }
        if (n.flashPNext || s.flashPNext === n.id) {
          overlays.push({
            id: `flash:pnext:${n.id}`,
            kind: 'circleFlash',
            x: n.x + cell + cell / 2,
            y: n.y + cell / 2,
            r: VISUAL.overlay.pNextFlashRadius
          });
        }
        if (n.flashElement || s.flashElement === n.id) {
          overlays.push({
            id: `flash:elem:${n.id}`,
            kind: 'boxFlash',
            x: n.x - VISUAL.node.elementFlashPadding,
            y: n.y - VISUAL.node.elementFlashPadding,
            w: cell + VISUAL.overlay.elementFlashExpansion,
            h: cell + VISUAL.overlay.elementFlashExpansion
          });
        }
        if (n.flashNodeCross) {
          overlays.push({
            id: `cross:node:${n.id}`,
            kind: 'cross',
            x: n.x,
            y: n.y,
            w: nodeW,
            h: cell
          });
        }
      }

      if (s.flashPNodeCross && s.pnode) {
        overlays.push({
          id: 'cross:pnode',
          kind: 'cross',
          x: s.pnode.x,
          y: s.pnode.y,
          w: VISUAL.pointerBox.width,
          h: VISUAL.pointerBox.height
        });
      }

      if (s.flashAuxCross) {
        for (const p of s.ptrs || []) {
          overlays.push({
            id: `cross:aux:${p.label}`,
            kind: 'cross',
            x: p.x,
            y: p.y,
            w: VISUAL.pointerBox.width,
            h: VISUAL.pointerBox.height
          });
        }
      }

      if (s.flashPtrs && s.flashPtrs.length > 0) {
        for (const p of s.ptrs || []) {
          if (s.flashPtrs.includes(p.label)) {
            overlays.push({
              id: `flash:ptr:${p.label}`,
              kind: 'circleFlash',
              x: p.x + VISUAL.pointerBox.centerX,
              y: p.y + VISUAL.pointerBox.centerY,
              r: 28
            });
          }
        }
      }

      if (s.flashPtrCross && s.flashPtrCross.length > 0) {
        for (const p of s.ptrs || []) {
          if (s.flashPtrCross.includes(p.label)) {
            overlays.push({
              id: `cross:ptr:${p.label}`,
              kind: 'cross',
              x: p.x,
              y: p.y,
              w: VISUAL.pointerBox.width,
              h: VISUAL.pointerBox.height
            });
          }
        }
      }

      return {
        records,
        pointers,
        connectors,
        dots,
        overlays,
        animated: hasActiveFlash(s),
        bounds: (b ? snapB.resolved.bounds : snapA.resolved.bounds) || domain.CLinkedListLayout.getBounds(null)
      };
    }
  };

  domain.themes = core.CORE_THEMES;
  domain.sceneCompiler = CLinkedListSceneCompiler;
  domain.CLinkedListSceneCompiler = CLinkedListSceneCompiler;
})(globalThis);

(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const singly = (domains.singly = domains.singly || {});

  function getRefColor(theme, isRed, isGreen, isDangling = false) {
    if (isRed) return theme.RED;
    if (isGreen) return theme.GREEN;
    if (isDangling) return theme.DANGLING;
    return theme.PTR_BLUE;
  }

  function interpolateSinglyMeta(A, B, t) {
    const SINGLY_VISUAL = singly.SINGLY_VISUAL;
    const cell = SINGLY_VISUAL.node.cell;
    const lerp = (x, y) => x + (y - x) * t;
    const nodeMap = s => new Map((s.nodes || []).map(n => [n.id, n]));
    const nodeTip = (s, id, mode = 'middle') => {
      if (id == null) return null;
      const n = nodeMap(s).get(id);
      if (!n) return null;
      return {
        x: n.x,
        y: mode === 'corner' ? n.y : n.y + cell / 2
      };
    };
    const explicitTip = o => {
      if (!o) return null;
      if (o.targetX !== undefined && o.targetY !== undefined) return { x: o.targetX, y: o.targetY };
      if (o.firstTargetX !== undefined && o.firstTargetY !== undefined) return { x: o.firstTargetX, y: o.firstTargetY };
      return null;
    };
    const pointerTip = (s, p, mode = 'corner') => {
      if (!p) return null;
      return nodeTip(s, p.target, mode) || explicitTip(p);
    };
    const interpolateTip = (ta, tb) => {
      if (ta && tb) return { tipX: lerp(ta.x, tb.x), tipY: lerp(ta.y, tb.y) };
      return {};
    };

    const resolvePointerState = singly.resolvePointerState;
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
            a.detourAmount !== undefined || b.detourAmount !== undefined ? dA + (dB - dA) * t : b.detourAmount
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
        tipA = { x: A.pnode.x + SINGLY_VISUAL.pointerBox.centerX, y: A.pnode.y + SINGLY_VISUAL.pointerBox.centerY };
      } else if (tipA && !tipB && (B.pnode.target === null || B.pnode.target === undefined) && pnodeStateB !== 'uninitialized' && interpolateNull && t < 0.96) {
        tipB = { x: B.pnode.x + SINGLY_VISUAL.pointerBox.centerX, y: B.pnode.y + SINGLY_VISUAL.pointerBox.centerY };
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
            tipA = { x: a.x + SINGLY_VISUAL.pointerBox.centerX, y: a.y + SINGLY_VISUAL.pointerBox.centerY };
          } else if (tipA && !tipB && (b.target === null || b.target === undefined) && ptrStateB !== 'uninitialized' && interpolateNull && t < 0.96) {
            tipB = { x: b.x + SINGLY_VISUAL.pointerBox.centerX, y: b.y + SINGLY_VISUAL.pointerBox.centerY };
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

    const sx = SINGLY_VISUAL.struct.x + SINGLY_VISUAL.struct.fieldWidth / 2;
    const sy = SINGLY_VISUAL.struct.y + cell / 2;
    let fTipA = nodeTip(A, A.firstId, 'middle') || explicitTip(A);
    let fTipB = nodeTip(B, B.firstId, 'middle') || explicitTip(B);
    const firstStateB = resolvePointerState(B.firstState, B.firstId, B.firstTargetX !== undefined && B.firstTargetY !== undefined);
    if (!fTipA && fTipB && (A.firstId === null || A.firstId === undefined)) fTipA = { x: sx, y: sy };
    else if (fTipA && !fTipB && (B.firstId === null || B.firstId === undefined) && firstStateB !== 'uninitialized' && interpolateNull && t < 0.96) fTipB = { x: sx, y: sy };
    const pFirstTip = interpolateTip(fTipA, fTipB);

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
      pFirstDetourAmount
    };
  }

  const SinglySceneCompiler = {
    handlesInterpolation: true,

    compile(ctx) {
      const SINGLY_VISUAL = singly.SINGLY_VISUAL;
      const resolvePointerState = singly.resolvePointerState;
      const getSinglySceneBounds = singly.getSinglySceneBounds;
      const { snapA, snapB, t, theme, hoveredRecordId } = ctx;
      const records = [];
      const pointers = [];
      const connectors = [];
      const dots = [];
      const overlays = [];

      const cell = SINGLY_VISUAL.node.cell;
      const nodeW = SINGLY_VISUAL.node.width;
      const sx = SINGLY_VISUAL.struct.x;
      const sy = SINGLY_VISUAL.struct.y;
      const sw = SINGLY_VISUAL.struct.fieldWidth;

      const metaA = snapA?.resolved;
      const metaB = snapB?.resolved;
      const s = metaA && metaB ? interpolateSinglyMeta(metaA, metaB, t) : metaA ?? null;

      if (!s) {
        records.push({
          id: 'struct:first',
          x: sx,
          y: sy,
          w: sw,
          h: cell,
          shape: 'cells',
          alpha: 1,
          interactive: false,
          leftLabel: {
            text: 'p_first',
            offsetX: -SINGLY_VISUAL.struct.labelOffsetX,
            offsetY: cell / 2,
            font: SINGLY_VISUAL.fonts.structLabel,
            color: theme.TEXT_DARK
          },
          cells: [
            {
              offsetX: 0,
              w: sw,
              h: cell * SINGLY_VISUAL.struct.rowHeightFactor,
              radius: 7,
              fill: theme.NODE_PTR_BG
            }
          ]
        });
        dots.push({
          x: sx + sw / 2,
          y: sy + cell / 2,
          r: SINGLY_VISUAL.struct.pointerDotRadius,
          color: theme.PTR_BLUE,
          alpha: 1
        });
        return { records, pointers, connectors, dots, overlays, bounds: getSinglySceneBounds(null) };
      }

      const nodeById = id => (id == null ? undefined : (s.nodes || []).find(n => n.id === id));

      // 1. p_first struct box & dot
      const firstNode = nodeById(s.firstId);
      const hasFirstExplicitCoords = s.firstTargetX !== undefined && s.firstTargetY !== undefined;
      const isFirstDangling =
        Boolean(s.firstDangling) ||
        (s.firstId !== null && s.firstId !== undefined && !firstNode && hasFirstExplicitCoords);
      const firstState = resolvePointerState(s.firstState, s.firstId, hasFirstExplicitCoords);
      const firstCol = getRefColor(theme, s.redPFirst, s.greenPFirst, isFirstDangling);

      records.push({
        id: 'struct:first',
        x: sx,
        y: sy,
        w: sw,
        h: cell,
        shape: 'cells',
        alpha: 1,
        interactive: false,
        leftLabel: {
          text: 'p_first',
          offsetX: -SINGLY_VISUAL.struct.labelOffsetX,
          offsetY: cell / 2,
          font: SINGLY_VISUAL.fonts.structLabel,
          color: theme.TEXT_DARK
        },
        cells: [
          {
            offsetX: 0,
            w: sw,
            h: cell * SINGLY_VISUAL.struct.rowHeightFactor,
            radius: 7,
            fill: theme.NODE_PTR_BG
          }
        ]
      });

      if (firstState !== 'uninitialized') {
        dots.push({
          x: sx + sw / 2,
          y: sy + cell / 2,
          r: SINGLY_VISUAL.struct.pointerDotRadius,
          color: firstCol,
          alpha: 1
        });
      }

      // 2. List nodes
      for (const n of s.nodes || []) {
        const alpha = n.alpha !== undefined ? n.alpha : 1;
        const recId = `node:${n.id}`;
        const isHovered = hoveredRecordId === recId;
        const str = String(n.e);
        const fontSize = str.length <= 2 ? 28 : str.length === 3 ? 21 : str.length === 4 ? 17 : 13;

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
            anchorY: n.y - 16
          },
          headerLabel:
            n.index !== undefined
              ? {
                  text: String(n.index),
                  offsetX: cell - SINGLY_VISUAL.node.indexLabelOffsetX,
                  offsetY: -SINGLY_VISUAL.node.indexLabelOffsetY,
                  font: SINGLY_VISUAL.fonts.index,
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
              font: `700 ${fontSize}px "Segoe UI", Arial, sans-serif`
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
            r: SINGLY_VISUAL.node.pointerDotRadius,
            color: nextCol,
            alpha
          });
        }

        // Node p_next arrow
        if (!(n.next === null || n.next === undefined) || n.tipX !== undefined) {
          const tx = n.tipX ?? (nextNode ? nextNode.x : undefined);
          const ty = n.tipY ?? (nextNode ? nextNode.y + cell / 2 : undefined);
          if (tx !== undefined && ty !== undefined) {
            const px = n.x + cell + cell / 2;
            const py = n.y + cell / 2;
            const amount = n.detourAmount ?? (n.detourNext ? 1 : 0);

            if (amount > SINGLY_VISUAL.stroke.detourThreshold) {
              connectors.push({
                id: `node:${n.id}:next`,
                route: 'detour',
                x1: px,
                y1: py,
                x2: tx,
                y2: ty,
                amount,
                offset: SINGLY_VISUAL.stroke.detourOffset,
                color: nextCol,
                lineWidth: SINGLY_VISUAL.stroke.normalWidth,
                head: SINGLY_VISUAL.stroke.arrowHeadLength,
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
                lineWidth: SINGLY_VISUAL.stroke.normalWidth,
                head: SINGLY_VISUAL.stroke.arrowHeadLength,
                dashed: false,
                alpha
              });
            }
          }
        }
      }

      // 3. p_first arrow
      const fTx = s.tipX ?? (firstNode ? firstNode.x : s.firstTargetX);
      const fTy = s.tipY ?? (firstNode ? firstNode.y + cell / 2 : s.firstTargetY);
      if (fTx !== undefined && fTy !== undefined) {
        const amount = s.pFirstDetourAmount ?? (s.detourPFirst ? 1 : 0);
        const arrowDangling =
          Boolean(s.firstDangling) ||
          (s.firstId !== null && s.firstId !== undefined && !firstNode);
        const arrowCol = getRefColor(theme, s.redPFirst, s.greenPFirst, arrowDangling);

        if (amount > SINGLY_VISUAL.stroke.detourThreshold) {
          connectors.push({
            id: 'struct:first:arrow',
            route: 'detour',
            x1: sx + sw / 2,
            y1: sy + cell / 2,
            x2: fTx,
            y2: fTy,
            amount,
            offset: SINGLY_VISUAL.stroke.detourOffset,
            color: arrowCol,
            lineWidth: SINGLY_VISUAL.stroke.normalWidth,
            head: SINGLY_VISUAL.stroke.arrowHeadLength,
            alpha: 1
          });
        } else {
          connectors.push({
            id: 'struct:first:arrow',
            route: 'straight',
            x1: sx + sw / 2,
            y1: sy + cell / 2,
            x2: fTx,
            y2: fTy,
            color: arrowCol,
            lineWidth: SINGLY_VISUAL.stroke.normalWidth,
            head: SINGLY_VISUAL.stroke.arrowHeadLength,
            dashed: arrowDangling,
            alpha: 1
          });
        }
      }

      // 4. p_node box & arrow
      if (s.pnode) {
        const p = s.pnode;
        const pAlpha = p.alpha !== undefined ? p.alpha : 1;
        const pState = resolvePointerState(p.state, p.target);
        const pCol = getRefColor(theme, s.redPNode, s.greenPNode, false);

        pointers.push({
          id: 'ptr:p_node',
          label: p.label || 'p_node',
          labelPosition: 'left',
          labelOffsetX: -SINGLY_VISUAL.pointerBox.labelOffsetX,
          labelOffsetY: SINGLY_VISUAL.pointerBox.labelBaselineOffsetY,
          labelBaseline: 'alphabetic',
          labelFont: SINGLY_VISUAL.fonts.pointerLabel,
          labelColor: theme.TEXT_DARK,
          x: p.x,
          y: p.y,
          w: SINGLY_VISUAL.pointerBox.width,
          h: SINGLY_VISUAL.pointerBox.height,
          fill: theme.NODE_PTR_BG,
          radius: 7,
          alpha: pAlpha,
          showDot: pState !== 'uninitialized',
          dotColor: pCol,
          dotR: SINGLY_VISUAL.pointerBox.dotRadius
        });

        const tNode = nodeById(p.target);
        const tx = p.tipX ?? (tNode ? tNode.x : undefined);
        const ty = p.tipY ?? (tNode ? tNode.y + cell / 2 : undefined);
        if (tx !== undefined && ty !== undefined) {
          connectors.push({
            id: 'ptr:p_node:arrow',
            route: 'straight',
            x1: p.x + SINGLY_VISUAL.pointerBox.centerX,
            y1: p.y + SINGLY_VISUAL.pointerBox.centerY,
            x2: tx,
            y2: ty,
            color: pCol,
            lineWidth: SINGLY_VISUAL.stroke.normalWidth,
            head: SINGLY_VISUAL.stroke.arrowHeadLength,
            dashed: false,
            alpha: pAlpha
          });
        }
      }

      // 5. Aux traversal pointers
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
          labelOffsetX: SINGLY_VISUAL.pointerBox.centerX,
          labelOffsetY: -SINGLY_VISUAL.pointerBox.auxLabelYOffset,
          labelBaseline: 'alphabetic',
          labelFont: SINGLY_VISUAL.fonts.auxPointerLabel,
          labelColor: theme.TEXT_DARK,
          x: p.x,
          y: p.y,
          w: SINGLY_VISUAL.pointerBox.width,
          h: SINGLY_VISUAL.pointerBox.height,
          fill: theme.NODE_PTR_BG,
          radius: 7,
          alpha: pAlpha,
          showDot: ptrState !== 'uninitialized',
          dotColor: col,
          dotR: SINGLY_VISUAL.pointerBox.dotRadius
        });

        const tx = p.tipX ?? (tNode ? tNode.x : p.targetX);
        const ty = p.tipY ?? (tNode ? tNode.y : p.targetY);
        if (tx !== undefined && ty !== undefined) {
          connectors.push({
            id: `ptr:${p.label}:arrow`,
            route: 'straight',
            x1: p.x + SINGLY_VISUAL.pointerBox.centerX,
            y1: p.y + SINGLY_VISUAL.pointerBox.centerY,
            x2: tx,
            y2: ty,
            color: col,
            lineWidth: SINGLY_VISUAL.stroke.normalWidth,
            head: SINGLY_VISUAL.stroke.arrowHeadLength,
            dashed: isDangling,
            alpha: pAlpha
          });
        }
      }

      // 6. Temporary lengthBox (`size`)
      if (s.lengthBox) {
        const box = s.lengthBox;
        const bw = box.w ?? cell;
        const bh = box.h ?? cell;
        records.push({
          id: 'struct:lengthBox',
          x: box.x,
          y: box.y,
          w: bw,
          h: bh,
          shape: 'cells',
          alpha: 1,
          interactive: false,
          leftLabel: {
            text: box.label ?? 'size',
            offsetX: -SINGLY_VISUAL.struct.labelOffsetX,
            offsetY: bh / 2,
            font: SINGLY_VISUAL.fonts.structLabel,
            color: theme.TEXT_DARK
          },
          headerLabel: {
            text: String(box.value ?? 0),
            offsetX: bw / 2,
            offsetY: bh / 2 + SINGLY_VISUAL.node.valueBaselineCorrection,
            font: '700 30px "Segoe UI", Arial, sans-serif',
            color: theme.VAL_TEXT,
            align: 'center',
            baseline: 'middle'
          },
          cells: [
            {
              offsetX: 0,
              w: bw,
              h: bh * SINGLY_VISUAL.struct.rowHeightFactor,
              radius: 7,
              fill: theme.NODE_VAL_BG
            }
          ]
        });
      }

      // 7. Flash & cross overlays
      if (s.flashPFirst) {
        overlays.push({
          id: 'flash:pfirst',
          kind: 'circleFlash',
          x: sx + sw / 2,
          y: sy + cell / 2,
          r: SINGLY_VISUAL.overlay.structFlashRadius
        });
      }

      for (const n of s.nodes || []) {
        if (n.flashNew) {
          overlays.push({
            id: `flash:new:${n.id}`,
            kind: 'boxFlash',
            x: n.x - SINGLY_VISUAL.node.flashPadding,
            y: n.y - SINGLY_VISUAL.node.flashPadding,
            w: nodeW + SINGLY_VISUAL.overlay.nodeFlashExpansion,
            h: cell + SINGLY_VISUAL.overlay.nodeFlashExpansion
          });
        }
        if (n.flashPNext || s.flashPNext === n.id) {
          overlays.push({
            id: `flash:pnext:${n.id}`,
            kind: 'circleFlash',
            x: n.x + cell + cell / 2,
            y: n.y + cell / 2,
            r: SINGLY_VISUAL.overlay.pNextFlashRadius
          });
        }
        if (n.flashElement || s.flashElement === n.id) {
          overlays.push({
            id: `flash:elem:${n.id}`,
            kind: 'boxFlash',
            x: n.x - SINGLY_VISUAL.node.elementFlashPadding,
            y: n.y - SINGLY_VISUAL.node.elementFlashPadding,
            w: cell + SINGLY_VISUAL.overlay.elementFlashExpansion,
            h: cell + SINGLY_VISUAL.overlay.elementFlashExpansion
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
          w: SINGLY_VISUAL.pointerBox.width,
          h: SINGLY_VISUAL.pointerBox.height
        });
      }

      if (s.flashAuxCross) {
        for (const p of s.ptrs || []) {
          overlays.push({
            id: `cross:aux:${p.label}`,
            kind: 'cross',
            x: p.x,
            y: p.y,
            w: SINGLY_VISUAL.pointerBox.width,
            h: SINGLY_VISUAL.pointerBox.height
          });
        }
      }

      if (s.flashPtrs && s.flashPtrs.length > 0) {
        for (const p of s.ptrs || []) {
          if (s.flashPtrs.includes(p.label)) {
            overlays.push({
              id: `flash:ptr:${p.label}`,
              kind: 'circleFlash',
              x: p.x + SINGLY_VISUAL.pointerBox.centerX,
              y: p.y + SINGLY_VISUAL.pointerBox.centerY,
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
              w: SINGLY_VISUAL.pointerBox.width,
              h: SINGLY_VISUAL.pointerBox.height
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
        bounds: getSinglySceneBounds(s)
      };
    }
  };

  singly.interpolateSinglyMeta = interpolateSinglyMeta;
  singly.SinglySceneCompiler = SinglySceneCompiler;
})(globalThis);

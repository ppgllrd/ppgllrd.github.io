(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const avl = (domains.avl = domains.avl || {});

  function indexTree(rootNode, layout) {
    const map = new Map();
    const walk = (node, parent, side) => {
      if (!node) return;
      const pos = layout.get(node.id);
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
    walk(rootNode, null, null);
    return map;
  }

  function flattenNodes(snap) {
    const res = [];
    const { layout, metrics } = snap.resolved;
    const trav = (n, p, pPos, side) => {
      if (!n) return;
      const pos = layout.get(n.id);
      const m = metrics.get(n.id) || { depth: 0, height: 1, bf: 0, size: 1 };
      res.push({
        id: n.id,
        x: pos.x,
        y: pos.y,
        value: n.value,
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

  function interpolateNodes(snapA, snapB, t, structView) {
    const { getFloatingPos } = avl;
    const mapA = indexTree(snapA.state, snapA.resolved.layout);
    const mapB = indexTree(snapB.state, snapB.resolved.layout);
    const result = [];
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

        let pX;
        let pY;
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
          const fPos = getFloatingPos(snapA.resolved, floatA, structView);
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
          value: dB.node.value,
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

  function buildPathEdgeSet(pathIds) {
    const edgeSet = new Set();
    if (!pathIds || pathIds.length < 2) return edgeSet;
    for (let i = 0; i < pathIds.length - 1; i++) {
      edgeSet.add(`${pathIds[i]}->${pathIds[i + 1]}`);
    }
    return edgeSet;
  }

  function resolveColorKey(theme, colorKey) {
    if (!colorKey || colorKey === 'DEFAULT') return theme.NODE_VAL_BG;
    return theme[colorKey] || theme.NODE_VAL_BG;
  }

  function buildTooltip(node, theme, hh) {
    const bf = node.bf;
    let bfText = 'Balanced (0)';
    let color = theme.POSITIVE_LABEL;

    if (bf > 1) {
      bfText = `Left Heavy (+${bf}) - Unbalanced`;
      color = theme.DELETE;
    } else if (bf === 1) {
      bfText = 'Left Heavy (+1)';
      color = theme.DANGLING;
    } else if (bf < -1) {
      bfText = `Right Heavy (${bf}) - Unbalanced`;
      color = theme.DELETE;
    } else if (bf === -1) {
      bfText = 'Right Heavy (-1)';
      color = theme.DANGLING;
    }

    return {
      text: `${bfText} | H: ${node.height} | D: ${node.depth} | Subtree: ${node.size}`,
      color,
      anchorY: node.y - hh
    };
  }

  function compileCircleRecord(n, theme, showBalanceFactor, isHovered, alpha) {
    const { AVL_METRICS } = avl;
    const r = AVL_METRICS.nodeRadius;
    const fill = resolveColorKey(theme, n.colorKey);
    let textColor = theme.TEXT_ON_SOLID;
    if (!n.colorKey || n.colorKey === 'DEFAULT') textColor = theme.VAL_TEXT;
    else if (n.colorKey === 'CHECK') textColor = theme.CHECK_TEXT;
    else if (n.colorKey === 'CHILD') textColor = theme.CHILD_TEXT;
    else if (n.colorKey === 'FOUND') textColor = theme.FOUND_TEXT;

    const str = String(n.value);
    const fontSize = str.length <= 2 ? 21 : str.length === 3 ? 17 : str.length === 4 ? 14 : 11;

    const badges = [
      {
        x: r * 0.72,
        y: -r * 0.72,
        r: 10,
        fill: theme.BADGE_BG,
        stroke: theme.PTR_BLUE,
        lineWidth: 1.2,
        text: String(n.height),
        textColor: theme.PTR_BLUE,
        font: '700 10px "Segoe UI", Arial, sans-serif'
      }
    ];

    if (showBalanceFactor) {
      const bfColor =
        Math.abs(n.bf) > 1 ? theme.DELETE : n.bf === 0 ? theme.POSITIVE_LABEL : theme.DANGLING;
      badges.push({
        x: -r * 0.72,
        y: -r * 0.72,
        r: 10,
        fill: theme.BADGE_BG,
        stroke: bfColor,
        lineWidth: 1.3,
        text: n.bf > 0 ? `+${n.bf}` : `${n.bf}`,
        textColor: bfColor,
        font: '700 9.5px "Segoe UI", Arial, sans-serif'
      });
    }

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
      text: str,
      textColor,
      font: `700 ${fontSize}px "Segoe UI", Arial, sans-serif`,
      badges,
      hitBoxes: [{ shape: 'circle', offsetX: 0, offsetY: 0, r }],
      tooltip: buildTooltip(n, theme, r)
    };
  }

  function compileStructRecord(
    n,
    theme,
    showBalanceFactor,
    showNulls,
    activeNull,
    isHovered,
    alpha,
    connectors,
    dots,
    overlays
  ) {
    const { AVL_METRICS, getValBoxWidth } = avl;
    const w = AVL_METRICS.structW;
    const h = AVL_METRICS.structH;
    const hw = w / 2;
    const hh = h / 2;
    const ptrW = AVL_METRICS.structPtrW;
    const hW = AVL_METRICS.structHeightW;
    const gap = AVL_METRICS.structCellGap;

    const valW = getValBoxWidth(n.value);
    const valH = AVL_METRICS.structValH;
    const valLeft = -hw - AVL_METRICS.structValGap - valW;
    const valTop = -hh;

    const xElem = -hw;
    const xHeight = xElem + ptrW + gap;
    const xLeft = xHeight + hW + gap;
    const xRight = xLeft + ptrW + gap;

    const isHighlighted = Boolean(n.colorKey && n.colorKey !== 'DEFAULT');
    let valFill = theme.NODE_VAL_BG;
    let valTextCol = theme.VAL_TEXT;
    if (isHighlighted) {
      valFill = resolveColorKey(theme, n.colorKey);
      if (n.colorKey === 'CHECK') valTextCol = theme.CHECK_TEXT;
      else if (n.colorKey === 'CHILD') valTextCol = theme.CHILD_TEXT;
      else if (n.colorKey === 'FOUND') valTextCol = theme.FOUND_TEXT;
      else valTextCol = theme.TEXT_ON_SOLID;
    }

    const str = String(n.value);
    const valFontSize = str.length <= 2 ? 20 : str.length === 3 ? 16 : str.length === 4 ? 13 : 11;

    const cells = [
      {
        offsetX: valLeft + hw,
        offsetY: valTop + hh,
        w: valW,
        h: valH,
        fill: valFill,
        radius: 4,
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
        fill: theme.STRUCT_ELEM_PTR_BG
      },
      {
        offsetX: xHeight + hw,
        offsetY: 0,
        w: hW,
        h,
        radius: 4,
        fill: theme.STRUCT_META_BG,
        text: String(n.height),
        textColor: theme.STRUCT_META_TEXT,
        font: '600 18px "Segoe UI", Arial, sans-serif'
      },
      {
        offsetX: xLeft + hw,
        offsetY: 0,
        w: ptrW,
        h,
        radius: 4,
        fill: theme.NODE_PTR_BG
      },
      {
        offsetX: xRight + hw,
        offsetY: 0,
        w: ptrW,
        h,
        radius: 4,
        fill: theme.NODE_PTR_BG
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
        color: theme.PTR_BLUE,
        alpha,
        lineWidth: 2.2 * sc,
        head: 10 * sc
      });
      dots.push({
        x: dotWorldX,
        y: dotWorldY,
        r: 4.2 * sc,
        color: theme.PTR_BLUE,
        alpha
      });

      const handleNullCell = (cellCenterOffsetX, side, hasChild) => {
        const isActiveNull = Boolean(!hasChild && activeNull && activeNull.side === side);
        if (!hasChild && (showNulls || isActiveNull)) {
          const dotCol = isActiveNull && activeNull ? resolveColorKey(theme, activeNull.colorKey) : theme.PTR_BLUE;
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
              font: '700 9.5px "Consolas", monospace',
              alpha
            });
          }
        }
      };

      handleNullCell(xLeft + ptrW / 2, 'L', n.hasLeft);
      handleNullCell(xRight + ptrW / 2, 'R', n.hasRight);
    }

    const badges = [];
    if (showBalanceFactor) {
      const bfColor =
        Math.abs(n.bf) > 1 ? theme.DELETE : n.bf === 0 ? theme.POSITIVE_LABEL : theme.DANGLING;
      badges.push({
        x: w + 2,
        y: -2,
        r: 10,
        fill: theme.BADGE_BG,
        stroke: bfColor,
        lineWidth: 1.3,
        text: n.bf > 0 ? `+${n.bf}` : `${n.bf}`,
        textColor: bfColor,
        font: '700 9.5px "Segoe UI", Arial, sans-serif'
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
      tooltip: buildTooltip(n, theme, hh)
    };
  }

  function compileStructEdge(n, pNode, strokeColor, lineWidth, edgeAlpha, theme, connectors, dots) {
    if (n.parentX === undefined || n.parentY === undefined) return;
    const { AVL_METRICS } = avl;
    const pScale = pNode ? pNode.scale : 1;
    const hw = AVL_METRICS.structW / 2;
    const hh = (AVL_METRICS.structH / 2) * pScale;
    const gap = AVL_METRICS.structCellGap;
    const ptrW = AVL_METRICS.structPtrW;
    const hW = AVL_METRICS.structHeightW;

    const leftCellCenterX = -hw + ptrW + gap + hW + gap + ptrW / 2;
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
      color: theme.PTR_BLUE,
      alpha: edgeAlpha
    });
  }

  const AVLSceneCompiler = {
    handlesInterpolation: true,

    compile(ctx) {
      const { AVL_METRICS, getFloatingPos, halfH, halfW, levelHeight, topOffset } = avl;
      const { snapA, snapB, t, rawMorphProgress, playbackState, theme, viewOpts, hoveredRecordId, dimGroupIds } = ctx;
      const structView = Boolean(viewOpts.structView);
      const showBF = Boolean(viewOpts.showBalanceFactor);
      const showNulls = Boolean(viewOpts.showNulls);

      const guides = [];
      const backConnectors = [];
      const records = [];
      const pointers = [];
      const connectors = [];
      const dots = [];
      const overlays = [];

      if (!snapA || (!snapA.state && !snapB?.state)) {
        if (structView) {
          pointers.push({
            id: 'ptr:root',
            label: 'root',
            labelPosition: 'left',
            labelColor: theme.TEXT_DARK,
            labelFont: '600 15px "Consolas", monospace',
            x: -AVL_METRICS.structPtrW / 2,
            y: 50,
            w: AVL_METRICS.structPtrW,
            h: AVL_METRICS.structH,
            fill: theme.NODE_PTR_BG,
            dotColor: theme.PTR_BLUE,
            dotR: 4.2,
            alpha: 1
          });
        }
        return { guides, backConnectors, records, pointers, connectors, dots, overlays };
      }

      let nodesToDraw = [];
      let floatingInfo = null;
      let arrowsToDraw = [];
      let transferInfo = null;
      let activeNull = null;
      let pathIds = [];
      let unbalancedPathIds = [];
      let rotationSpec = null;

      const hh = halfH(structView);
      const hw = halfW(structView);

      if (snapB) {
        nodesToDraw = interpolateNodes(snapA, snapB, t, structView);

        if (snapB.meta.floating) {
          const posB = getFloatingPos(snapB.resolved, snapB.meta.floating, structView);
          if (posB) {
            const isPillOnly = Boolean(snapB.meta.floating.pillOnly);
            let startX = posB.x;
            let startY = isPillOnly ? posB.y - 14 : posB.targetY - hh * 3.5;
            let alpha = Math.min(1, t * 1.4);

            if (snapA.meta.floating) {
              const posA = getFloatingPos(snapA.resolved, snapA.meta.floating, structView);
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
              targetX: posB.targetX,
              targetY: posB.targetY,
              targetVal: activeFloat.targetVal,
              isNullTarget: Boolean(snapB.meta.floating.isNullTarget),
              pillOnly: isPillOnly,
              showDecision: snapB.meta.floating.targetVal !== undefined
            };
          }
        } else if (snapA.meta.floating && snapA.state === snapB.state && !snapA.meta.floating.pillOnly) {
          const posA = getFloatingPos(snapA.resolved, snapA.meta.floating, structView);
          if (posA) {
            floatingInfo = {
              x: posA.x + (posA.targetX - posA.x) * t,
              y: posA.y + (posA.targetY - posA.y) * t,
              scale: 0.86 * (1 - 0.35 * t),
              alpha: Math.max(0, 1 - t),
              value: snapA.meta.floating.val,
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
            t
          };
        }

        arrowsToDraw = snapB.meta.arrows || [];
        activeNull = (t > 0.5 ? snapB.meta.activeNull : snapA.meta.activeNull) || null;
        pathIds =
          (t > 0.5 ? snapB.meta?.pathIds : snapA.meta?.pathIds) || [];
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
          const pos = getFloatingPos(snapA.resolved, snapA.meta.floating, structView);
          if (pos) {
            floatingInfo = {
              x: pos.x,
              y: pos.y,
              scale: 0.86,
              alpha: 1,
              value: snapA.meta.floating.val,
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
        const lvlH = levelHeight(structView);
        const topOff = topOffset(structView);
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
          labelColor: theme.TEXT_DARK,
          labelFont: '600 15px "Consolas", monospace',
          x: rx - AVL_METRICS.structPtrW / 2,
          y: ry - AVL_METRICS.structH / 2,
          w: AVL_METRICS.structPtrW,
          h: AVL_METRICS.structH,
          fill: theme.NODE_PTR_BG,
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
            color: theme.PTR_BLUE,
            alpha: rootAlpha,
            lineWidth: 2.5,
            head: 13
          });
        }

        dots.push({
          x: rx,
          y: ry,
          r: 4.2,
          color: theme.PTR_BLUE,
          alpha: rootAlpha
        });

        nodesToDraw.forEach(n => {
          let nodeAlpha = n.alpha;
          const isHovered = hoveredRecordId === `node:${n.id}`;
          if (dimGroupIds && !dimGroupIds.has(n.id)) nodeAlpha *= 0.35;
          const nodeActiveNull = activeNull && activeNull.nodeId === n.id ? activeNull : null;
          records.push(
            compileStructRecord(n, theme, showBF, showNulls, nodeActiveNull, isHovered, nodeAlpha, connectors, dots, overlays)
          );
        });

        nodesToDraw.forEach(n => {
          if (n.parentX === undefined) return;
          const edgeKey = `${n.parentId}->${n.id}`;
          if (pathEdgeSet.has(edgeKey) || unbalancedEdgeSet.has(edgeKey)) return;
          const pNode = nodeMap.get(n.parentId);
          let edgeAlpha = n.edgeAlpha !== undefined ? n.edgeAlpha : pNode ? Math.min(n.alpha, pNode.alpha) : n.alpha;
          if (dimGroupIds && (!dimGroupIds.has(n.id) || !dimGroupIds.has(n.parentId))) edgeAlpha *= 0.25;
          compileStructEdge(n, pNode, theme.PTR_BLUE, 2.5, edgeAlpha, theme, connectors, dots);
        });

        if (pathEdgeSet.size > 0) {
          nodesToDraw.forEach(n => {
            if (n.parentX === undefined) return;
            const edgeKey = `${n.parentId}->${n.id}`;
            if (!pathEdgeSet.has(edgeKey) || unbalancedEdgeSet.has(edgeKey)) return;
            const pNode = nodeMap.get(n.parentId);
            const edgeAlpha = n.edgeAlpha !== undefined ? n.edgeAlpha : n.alpha;
            compileStructEdge(n, pNode, theme.PATH_EDGE, 3.6, edgeAlpha, theme, connectors, dots);
          });
        }

        if (unbalancedEdgeSet.size > 0) {
          nodesToDraw.forEach(n => {
            if (n.parentX === undefined) return;
            if (!unbalancedEdgeSet.has(`${n.parentId}->${n.id}`)) return;
            const pNode = nodeMap.get(n.parentId);
            compileStructEdge(n, pNode, theme.UNBALANCED_EDGE, 4.2, 1, theme, connectors, dots);
          });
        }
      } else {
        const r = AVL_METRICS.nodeRadius;
        const getSegment = (n, pNode) => {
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
          const pNode = nodeMap.get(n.parentId);
          const seg = getSegment(n, pNode);
          if (!seg) return;
          let edgeAlpha = n.edgeAlpha !== undefined ? n.edgeAlpha : pNode ? Math.min(n.alpha, pNode.alpha) : n.alpha;
          if (dimGroupIds && (!dimGroupIds.has(n.id) || !dimGroupIds.has(n.parentId))) edgeAlpha *= 0.25;
          backConnectors.push({
            id: `edge:${edgeKey}`,
            route: 'line',
            ...seg,
            color: theme.PTR_BLUE,
            lineWidth: 2.5,
            alpha: edgeAlpha
          });
        });

        if (pathEdgeSet.size > 0) {
          nodesToDraw.forEach(n => {
            if (n.parentX === undefined) return;
            const edgeKey = `${n.parentId}->${n.id}`;
            if (!pathEdgeSet.has(edgeKey) || unbalancedEdgeSet.has(edgeKey)) return;
            const pNode = nodeMap.get(n.parentId);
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
            const pNode = nodeMap.get(n.parentId);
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

        const compileNullSide = (n, side, baseAlpha) => {
          const isActive = Boolean(activeNull && activeNull.nodeId === n.id && activeNull.side === side);
          if (!showNulls && !isActive) return;
          const col = isActive && activeNull ? resolveColorKey(theme, activeNull.colorKey) : theme.PTR_BLUE;
          const spread = isActive ? 8 : 8;
          const drop = isActive ? 15 : 15;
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
              font: '700 9.5px "Consolas", monospace',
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
          records.push(compileCircleRecord(n, theme, showBF, isHovered, nodeAlpha));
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
          let endX;
          let endX2;
          let cp1X;
          let cp1Y;
          let cp2X;
          let cp2Y;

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
            color: theme.RED,
            lineWidth: 4.5,
            head: 15,
            alpha: rotationSpec.alpha
          });
        }
      }

      const getLineGeometry = (fromX, fromY, toX, toY) => {
        const dx = toX - fromX;
        const dy = toY - fromY;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;
        const pad = (structView ? hh : AVL_METRICS.nodeRadius) + 5;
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
            color: theme.RED,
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
            color: theme.RED,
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
            stroke: theme.TEXT_ON_SOLID,
            lineWidth: 2,
            text: String(transferInfo.val),
            textColor: theme.TEXT_ON_SOLID,
            font: '700 13px "Segoe UI", Arial, sans-serif',
            alpha: 1
          });
        }
      }

      if (floatingInfo) {
        const { x, y, scale, alpha, value, targetX, targetY, targetVal, isNullTarget, pillOnly, showDecision } =
          floatingInfo;
        const r = AVL_METRICS.nodeRadius;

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
            text: str,
            textColor: theme.TEXT_ON_SOLID,
            font: `700 ${fontSize}px "Segoe UI", Arial, sans-serif`,
            badges: []
          });
        }

        if (showDecision && targetVal !== undefined) {
          let text;
          let pillColor;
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
            font: '700 11.5px "Segoe UI", Arial, sans-serif',
            alpha
          });
        }
      }

      return { guides, backConnectors, records, pointers, connectors, dots, overlays };
    }
  };

  avl.AVLSceneCompiler = AVLSceneCompiler;
})(globalThis);

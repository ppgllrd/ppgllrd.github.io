(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const bst = (domains.bst = domains.bst || {});

  function indexTree(rootNode, layout) {
    const map = new Map();
    const walk = (n, pId = null, side = null) => {
      if (!n) return;
      const pos = layout.get(n.id);
      if (pos) {
        map.set(n.id, {
          node: n,
          x: pos.x,
          y: pos.y,
          depth: pos.depth,
          height: n.height,
          pId,
          side
        });
      }
      walk(n.left, n.id, 'L');
      walk(n.right, n.id, 'R');
    };
    walk(rootNode);
    return map;
  }

  function flattenTree(snap) {
    const res = [];
    const layout = snap.resolved.layout;
    const meta = snap.meta || {};
    const processedSet = new Set(meta.processedIds || []);

    const walk = (n, p, side) => {
      if (!n) return;
      const pos = layout.get(n.id);
      if (!pos) return;
      const pPos = p ? layout.get(p.id) : null;
      let colorKey = meta.highlights?.get(n.id) || null;
      if (!colorKey && processedSet.has(n.id)) colorKey = 'PROCESSED';

      res.push({
        id: n.id,
        x: pos.x,
        y: pos.y,
        val: n.value,
        height: n.height,
        depth: pos.depth,
        colorKey,
        scale: 1,
        alpha: 1,
        parentId: p ? p.id : null,
        parentX: pPos ? pPos.x : undefined,
        parentY: pPos ? pPos.y : undefined,
        side,
        hasLeft: Boolean(n.left),
        hasRight: Boolean(n.right)
      });
      walk(n.left, n, 'L');
      walk(n.right, n, 'R');
    };

    walk(snap.state, null, null);
    return res;
  }

  function interpolateTrees(snapA, snapB, t, structView) {
    const { getFloatingPos } = bst;
    const mapA = indexTree(snapA.state, snapA.resolved.layout);
    const mapB = indexTree(snapB.state, snapB.resolved.layout);
    const result = [];
    const allIds = new Set([...mapA.keys(), ...mapB.keys()]);

    const getColorKey = (snap, id) => {
      const meta = snap.meta || {};
      const key = meta.highlights?.get(id) || null;
      if (key) return key;
      if ((meta.processedIds || []).includes(id)) return 'PROCESSED';
      return null;
    };

    allIds.forEach(id => {
      const dA = mapA.get(id);
      const dB = mapB.get(id);

      if (dA && dB) {
        const x = dA.x + (dB.x - dA.x) * t;
        const y = dA.y + (dB.y - dA.y) * t;
        const refSnap = t > 0.5 ? snapB : snapA;
        const refEntry = t > 0.5 ? dB : dA;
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
          val: refEntry.node.value,
          height: refEntry.height,
          depth: refEntry.depth,
          colorKey: getColorKey(refSnap, id),
          scale: 1,
          alpha: 1,
          parentId: dB.pId,
          parentX: pX,
          parentY: pY,
          side: dB.side,
          hasLeft: Boolean(refEntry.node.left),
          hasRight: Boolean(refEntry.node.right)
        });
      } else if (dB && !dA) {
        let startX = dB.x;
        let startY = dB.y;
        let startScale = 0.25;
        let fromFloating = false;

        const floatA = snapA.meta?.floating;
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
          val: dB.node.value,
          height: dB.height,
          depth: dB.depth,
          colorKey: getColorKey(snapB, id),
          scale: startScale + (1 - startScale) * t,
          alpha: fromFloating ? 1 : Math.min(1, t * 1.3),
          edgeAlpha: fromFloating ? t : Math.min(1, t * 1.3),
          parentId: dB.pId,
          parentX: pX,
          parentY: pY,
          side: dB.side,
          hasLeft: Boolean(dB.node.left),
          hasRight: Boolean(dB.node.right)
        });
      } else if (dA && !dB) {
        let pX;
        let pY;
        if (dA.pId !== null) {
          const pdA = mapA.get(dA.pId);
          if (pdA) {
            pX = pdA.x;
            pY = pdA.y;
          }
        }
        result.push({
          id,
          x: dA.x,
          y: dA.y,
          val: dA.node.value,
          height: dA.height,
          depth: dA.depth,
          colorKey: 'DELETE',
          scale: Math.max(0, 1 - t * 0.85),
          alpha: Math.max(0, 1 - t),
          parentId: dA.pId,
          parentX: pX,
          parentY: pY,
          side: dA.side,
          hasLeft: Boolean(dA.node.left),
          hasRight: Boolean(dA.node.right)
        });
      }
    });

    return result;
  }

  function resolveColorKey(theme, colorKey) {
    if (!colorKey || colorKey === 'DEFAULT') return theme.NODE_VAL_BG;
    return theme[colorKey] || theme.NODE_VAL_BG;
  }

  function getNodeColors(colorKey, theme) {
    if (colorKey === 'NEW') return { fill: theme.NEW, textColor: theme.TEXT_ON_SOLID };
    if (colorKey === 'VISIT') return { fill: theme.VISIT, textColor: theme.TEXT_ON_SOLID };
    if (colorKey === 'PIVOT') return { fill: theme.PIVOT, textColor: theme.TEXT_ON_SOLID };
    if (colorKey === 'FOUND') return { fill: theme.FOUND, textColor: theme.FOUND_TEXT };
    if (colorKey === 'DELETE') return { fill: theme.DELETE, textColor: theme.TEXT_ON_SOLID };
    if (colorKey === 'PROCESSED') return { fill: theme.PROCESSED, textColor: theme.TEXT_ON_SOLID };
    return { fill: theme.NODE_VAL_BG, textColor: theme.VAL_TEXT };
  }

  function compileCircleNode(n, theme, showDH, isHovered, alpha) {
    const { BST_METRICS } = bst;
    const r = BST_METRICS.nodeRadius;
    const { fill, textColor } = getNodeColors(n.colorKey, theme);
    const str = String(n.val);
    const fontSize = str.length <= 2 ? 21 : str.length === 3 ? 17 : str.length === 4 ? 14 : 11;

    const badges = [];
    if (showDH) {
      badges.push({
        x: -r * 0.72,
        y: -r * 0.72,
        r: 10,
        fill: theme.BADGE_BG,
        stroke: theme.BADGE_DEPTH,
        lineWidth: 1.5,
        text: `${n.depth}`,
        textColor: theme.BADGE_DEPTH,
        font: '700 9px "Segoe UI", Arial, sans-serif'
      });
      badges.push({
        x: r * 0.72,
        y: -r * 0.72,
        r: 10,
        fill: theme.BADGE_BG,
        stroke: theme.PTR_BLUE,
        lineWidth: 1.5,
        text: `${n.height}`,
        textColor: theme.PTR_BLUE,
        font: '700 9px "Segoe UI", Arial, sans-serif'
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
      tooltip: {
        text: `Value: ${n.val} | Depth: ${n.depth} | Height: ${n.height}`,
        color: theme.PTR_BLUE,
        anchorY: n.y - r
      }
    };
  }

  function compileStructNode(n, theme, showNulls, activeNull, isHovered, alpha, connectors, dots, overlays) {
    const { BST_METRICS, getValBoxWidth } = bst;
    const ptrW = BST_METRICS.structPtrW;
    const gap = BST_METRICS.structCellGap;
    const w = BST_METRICS.structW;
    const h = BST_METRICS.structH;
    const hw = w / 2;
    const hh = h / 2;
    const valW = getValBoxWidth(n.val);
    const valH = BST_METRICS.structValH;
    const valLeft = -hw - BST_METRICS.structValGap - valW;
    const valTop = -hh;

    const xElem = -hw;
    const xLeft = xElem + ptrW + gap;
    const xRight = xLeft + ptrW + gap;

    const { fill: hiFill, textColor: hiText } = getNodeColors(n.colorKey, theme);
    const isHighlighted = Boolean(n.colorKey);
    const valFill = isHighlighted ? hiFill : theme.NODE_VAL_BG;
    const valText = isHighlighted ? hiText : theme.VAL_TEXT;

    const str = String(n.val);
    const fontSize = str.length <= 2 ? 20 : str.length === 3 ? 16 : str.length === 4 ? 13 : 11;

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
      cells: [
        {
          offsetX: valLeft + hw,
          offsetY: valTop + hh,
          w: valW,
          h: valH,
          radius: 4,
          fill: valFill,
          text: str,
          textColor: valText,
          font: `600 ${fontSize}px "Segoe UI", Arial, sans-serif`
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
      ],
      badges: [],
      hitBoxes: [
        { shape: 'rect', x: 0, y: 0, w, h },
        { shape: 'rect', x: valLeft + hw, y: valTop + hh, w: valW, h: valH }
      ],
      tooltip: {
        text: `Value: ${n.val} | Depth: ${n.depth} | Height: ${n.height}`,
        color: theme.PTR_BLUE,
        anchorY: n.y - hh
      }
    };
  }

  const BSTSceneCompiler = {
    handlesInterpolation: true,

    compile(ctx) {
      const { BST_METRICS, getFloatingPos, halfH, levelHeight, topOffset } = bst;
      const { snapA, snapB, t, theme, viewOpts, hoveredRecordId, dimGroupIds } = ctx;
      const structView = Boolean(viewOpts?.structView);
      const showNulls = viewOpts?.showNulls !== false;
      const showDH = Boolean(viewOpts?.showDepthHeight);

      const guides = [];
      const backConnectors = [];
      const records = [];
      const pointers = [];
      const connectors = [];
      const dots = [];
      const overlays = [];
      const screenOverlays = [];

      const activeMeta = (t > 0.5 && snapB ? snapB.meta : snapA?.meta) || {};
      if (activeMeta.sequence && activeMeta.sequence.length > 0) {
        screenOverlays.push({
          kind: 'sequenceRibbon',
          label: 'In-Order:',
          sequence: activeMeta.sequence
        });
      }

      const hasTree = Boolean(snapA?.state || snapB?.state);
      if (!snapA || !hasTree) {
        if (structView) {
          pointers.push({
            id: 'ptr:root',
            label: 'root',
            labelPosition: 'left',
            labelColor: theme.TEXT_DARK,
            labelFont: '600 15px "Consolas", monospace',
            x: -BST_METRICS.structPtrW / 2,
            y: 70 - BST_METRICS.structH / 2,
            w: BST_METRICS.structPtrW,
            h: BST_METRICS.structH,
            fill: theme.NODE_PTR_BG,
            dotColor: theme.PTR_BLUE,
            dotR: 4.2,
            alpha: 1
          });
        }
        return { guides, backConnectors, records, pointers, connectors, dots, overlays, screenOverlays };
      }

      const hh = halfH(structView);
      let nodesToDraw = [];
      let floatingInfo = null;
      let arrowsToDraw = [];
      let transferInfo = null;
      let activeNull = null;
      let pathIds = [];

      if (snapB) {
        nodesToDraw = interpolateTrees(snapA, snapB, t, structView);

        if (snapB.meta?.floating) {
          const posB = getFloatingPos(snapB.resolved, snapB.meta.floating, structView);
          if (posB) {
            const isPillOnly = Boolean(snapB.meta.floating.pillOnly);
            let startX = posB.x;
            let startY = isPillOnly ? posB.y - 14 : posB.targetY - hh * 3.5;
            let alpha = Math.min(1, t * 1.4);

            if (snapA.meta?.floating) {
              const posA = getFloatingPos(snapA.resolved, snapA.meta.floating, structView);
              if (posA) {
                startX = posA.x;
                startY = posA.y;
                alpha = 1;
              }
            }

            const activeFloat = t > 0.95 ? snapB.meta.floating : snapA.meta?.floating || snapB.meta.floating;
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
        } else if (snapA.meta?.floating && snapA.state === snapB.state && !snapA.meta.floating.pillOnly) {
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

        if (snapB.meta?.transfer) {
          transferInfo = {
            from: snapB.meta.transfer.from,
            to: snapB.meta.transfer.to,
            val: snapB.meta.transfer.val,
            t
          };
        }

        arrowsToDraw = snapB.meta?.arrows || [];
        activeNull = (t > 0.5 ? snapB.meta?.activeNull : snapA.meta?.activeNull) || null;
        pathIds = snapB.meta?.pathIds || [];
      } else {
        nodesToDraw = flattenTree(snapA);
        arrowsToDraw = snapA.meta?.arrows || [];
        activeNull = snapA.meta?.activeNull || null;
        pathIds = snapA.meta?.pathIds || [];

        if (snapA.meta?.transfer) {
          transferInfo = {
            from: snapA.meta.transfer.from,
            to: snapA.meta.transfer.to,
            val: snapA.meta.transfer.val,
            t: 1
          };
        }

        if (snapA.meta?.floating) {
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
      const pathEdgeSet = new Set();
      for (let i = 0; i < pathIds.length - 1; i++) {
        pathEdgeSet.add(`${pathIds[i]}->${pathIds[i + 1]}`);
      }

      const getAlpha = n => {
        let a = n.alpha;
        if (dimGroupIds && !dimGroupIds.has(n.id)) a *= 0.35;
        return a;
      };

      const getEdgeAlpha = (n, pNode) => {
        let a = n.edgeAlpha !== undefined ? n.edgeAlpha : pNode ? Math.min(n.alpha, pNode.alpha) : n.alpha;
        if (dimGroupIds && (!dimGroupIds.has(n.id) || !dimGroupIds.has(n.parentId))) a *= 0.25;
        return a;
      };

      if (structView) {
        const rootNode = nodesToDraw.find(n => n.parentId === null);
        if (rootNode) {
          const rx = rootNode.x;
          const ry = rootNode.y - (BST_METRICS.structH / 2) * rootNode.scale - 58;
          const ra = getAlpha(rootNode);
          pointers.push({
            id: 'ptr:root',
            label: 'root',
            labelPosition: 'left',
            labelColor: theme.TEXT_DARK,
            labelFont: '600 15px "Consolas", monospace',
            x: rx - BST_METRICS.structPtrW / 2,
            y: ry - BST_METRICS.structH / 2,
            w: BST_METRICS.structPtrW,
            h: BST_METRICS.structH,
            fill: theme.NODE_PTR_BG,
            showDot: false,
            alpha: ra
          });
          connectors.push({
            id: 'ptr:root:arrow',
            route: 'straight',
            x1: rx,
            y1: ry,
            x2: rootNode.x,
            y2: rootNode.y - (BST_METRICS.structH / 2) * rootNode.scale - 3,
            color: theme.PTR_BLUE,
            alpha: ra,
            lineWidth: 2.5,
            head: 13
          });
          dots.push({ x: rx, y: ry, r: 4.2, color: theme.PTR_BLUE, alpha: ra });
        }

        nodesToDraw.forEach(n => {
          const alpha = getAlpha(n);
          const isHovered = hoveredRecordId === `node:${n.id}`;
          const nodeActiveNull = activeNull && activeNull.nodeId === n.id ? activeNull : null;
          records.push(
            compileStructNode(n, theme, showNulls, nodeActiveNull, isHovered, alpha, connectors, dots, overlays)
          );
        });

        const compileStructEdge = (n, isPath) => {
          if (n.parentX === undefined || n.parentY === undefined) return;
          const pNode = nodeMap.get(n.parentId);
          const pScale = pNode ? pNode.scale : 1;
          const hw = BST_METRICS.structW / 2;
          const pHH = (BST_METRICS.structH / 2) * pScale;
          const gap = BST_METRICS.structCellGap;
          const ptrW = BST_METRICS.structPtrW;
          const leftCenter = -hw + ptrW + gap + ptrW / 2;
          const rightCenter = leftCenter + ptrW + gap;
          const x1 = n.parentX + (n.side === 'L' ? leftCenter : rightCenter) * pScale;
          const y1 = n.parentY;
          const x2 = n.x;
          const y2 = n.y - (BST_METRICS.structH / 2) * n.scale - 3;
          const exitY = y1 + (2 * pHH) / 3 + 8 * pScale;
          const lineWidth = isPath ? 3.6 : 2.5;
          const edgeAlpha = isPath ? (n.edgeAlpha !== undefined ? n.edgeAlpha : n.alpha) : getEdgeAlpha(n, pNode);

          connectors.push({
            id: `edge:${n.parentId}->${n.id}`,
            route: 'verticalExitArrow',
            x1,
            y1,
            x2,
            y2,
            exitY,
            useVerticalExit: y2 > exitY + 12,
            bend: 8 * pScale,
            color: isPath ? theme.PATH_EDGE : theme.PTR_BLUE,
            lineWidth,
            head: Math.min(15, Math.max(11, lineWidth * 4.8)),
            alpha: edgeAlpha
          });
          dots.push({ x: x1, y: y1, r: 4.2 * pScale, color: theme.PTR_BLUE, alpha: edgeAlpha });
        };

        nodesToDraw.forEach(n => {
          if (!pathEdgeSet.has(`${n.parentId}->${n.id}`)) compileStructEdge(n, false);
        });
        nodesToDraw.forEach(n => {
          if (pathEdgeSet.has(`${n.parentId}->${n.id}`)) compileStructEdge(n, true);
        });
      } else {
        const r = BST_METRICS.nodeRadius;
        const emitCircleEdge = (n, isPath) => {
          if (n.parentX === undefined || n.parentY === undefined) return;
          const pNode = nodeMap.get(n.parentId);
          const dx = n.x - n.parentX;
          const dy = n.y - n.parentY;
          const len = Math.hypot(dx, dy);
          const rStart = r * (pNode ? pNode.scale : 1);
          const rEnd = r * n.scale;
          if (len <= rStart + rEnd) return;
          const ux = dx / len;
          const uy = dy / len;
          const edgeAlpha = isPath ? (n.edgeAlpha !== undefined ? n.edgeAlpha : n.alpha) : getEdgeAlpha(n, pNode);

          backConnectors.push({
            id: isPath ? `pathedge:${n.parentId}->${n.id}` : `edge:${n.parentId}->${n.id}`,
            route: 'line',
            x1: n.parentX + ux * rStart,
            y1: n.parentY + uy * rStart,
            x2: n.x - ux * rEnd,
            y2: n.y - uy * rEnd,
            color: isPath ? theme.PATH_EDGE : theme.PTR_BLUE,
            lineWidth: isPath ? 4.5 : 2.5,
            roundCap: isPath,
            alpha: edgeAlpha
          });
        };

        nodesToDraw.forEach(n => {
          if (!pathEdgeSet.has(`${n.parentId}->${n.id}`)) emitCircleEdge(n, false);
        });
        nodesToDraw.forEach(n => {
          if (pathEdgeSet.has(`${n.parentId}->${n.id}`)) emitCircleEdge(n, true);
        });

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

          const alpha = getAlpha(n);
          const isHovered = hoveredRecordId === `node:${n.id}`;
          records.push(compileCircleNode(n, theme, showDH, isHovered, alpha));
        });
      }

      const getLineGeometry = (fromX, fromY, toX, toY) => {
        const dx = toX - fromX;
        const dy = toY - fromY;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;
        const pad = (structView ? hh : BST_METRICS.nodeRadius) + 5;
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
        const r = BST_METRICS.nodeRadius;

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

      return { guides, backConnectors, records, pointers, connectors, dots, overlays, screenOverlays };
    }
  };

  bst.BSTSceneCompiler = BSTSceneCompiler;
})(globalThis);

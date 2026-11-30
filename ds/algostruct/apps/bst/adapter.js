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

  function interpolateTrees(snapA, snapB, t) {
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
          val: dB.node.value,
          height: dB.height,
          depth: dB.depth,
          colorKey: getColorKey(snapB, id) || 'NEW',
          scale: 0.45 + 0.55 * t,
          alpha: Math.min(1, t * 1.4),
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

  function getNodeColors(colorKey, theme) {
    if (colorKey === 'NEW') return { fill: theme.NEW, textColor: '#FFFFFF' };
    if (colorKey === 'VISIT') return { fill: theme.VISIT, textColor: '#FFFFFF' };
    if (colorKey === 'PIVOT') return { fill: theme.PIVOT, textColor: '#FFFFFF' };
    if (colorKey === 'FOUND') return { fill: theme.FOUND, textColor: theme.FOUND_TEXT || '#FFFFFF' };
    if (colorKey === 'DELETE') return { fill: theme.DELETE, textColor: '#FFFFFF' };
    if (colorKey === 'PROCESSED') return { fill: theme.PROCESSED, textColor: '#FFFFFF' };
    return { fill: theme.DEFAULT, textColor: theme.TEXT };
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
        text: `d${n.depth}`,
        textColor: theme.BADGE_DEPTH,
        font: '700 9px "Segoe UI", Arial, sans-serif'
      });
      badges.push({
        x: r * 0.72,
        y: -r * 0.72,
        r: 10,
        fill: theme.BADGE_BG,
        stroke: theme.EDGE,
        lineWidth: 1.5,
        text: `h${n.height}`,
        textColor: theme.EDGE,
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
        color: theme.EDGE,
        anchorY: n.y - r
      }
    };
  }

  function compileStructNode(n, theme, showNulls, isHovered, alpha, connectors, dots) {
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
    const valFill = isHighlighted ? hiFill : theme.STRUCT_VAL_BG;
    const valText = isHighlighted ? hiText : theme.STRUCT_VAL_TEXT;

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

      if (showNulls) {
        if (!n.hasLeft) {
          dots.push({
            x: n.x + (xLeft + ptrW / 2) * sc,
            y: n.y,
            r: 4.2 * sc,
            color: theme.STRUCT_ARROW,
            alpha
          });
        }
        if (!n.hasRight) {
          dots.push({
            x: n.x + (xRight + ptrW / 2) * sc,
            y: n.y,
            r: 4.2 * sc,
            color: theme.STRUCT_ARROW,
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
      ],
      badges: [],
      hitBoxes: [
        { shape: 'rect', x: 0, y: 0, w, h },
        { shape: 'rect', x: valLeft + hw, y: valTop + hh, w: valW, h: valH }
      ],
      tooltip: {
        text: `Value: ${n.val} | Depth: ${n.depth} | Height: ${n.height}`,
        color: theme.EDGE,
        anchorY: n.y - hh
      }
    };
  }

  const BSTSceneCompiler = {
    handlesInterpolation: true,

    compile(ctx) {
      const { BST_METRICS, levelHeight, topOffset } = bst;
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
            labelColor: theme.STRUCT_ROOT_TEXT,
            labelFont: '600 15px Consolas, "Courier New", monospace',
            x: -BST_METRICS.structPtrW / 2,
            y: 70 - BST_METRICS.structH / 2,
            w: BST_METRICS.structPtrW,
            h: BST_METRICS.structH,
            fill: theme.STRUCT_ROOT_BG,
            dotColor: theme.STRUCT_ARROW,
            dotR: 4.2,
            alpha: 1
          });
        }
        return { guides, backConnectors, records, pointers, connectors, dots, overlays, screenOverlays };
      }

      const nodesToDraw = snapB ? interpolateTrees(snapA, snapB, t) : flattenTree(snapA);

      if (nodesToDraw.length > 0) {
        let maxDepth = 0;
        nodesToDraw.forEach(n => {
          if (n.depth > maxDepth) maxDepth = n.depth;
        });
        const lvlH = levelHeight(structView);
        const topOff = topOffset(structView);
        for (let d = 0; d <= maxDepth; d++) {
          guides.push({ y: d * lvlH + topOff, label: `d=${d}` });
        }
      }

      const nodeMap = new Map(nodesToDraw.map(n => [n.id, n]));
      const pathIds = activeMeta.pathIds || [];
      const pathEdgeSet = new Set();
      for (let i = 0; i < pathIds.length - 1; i++) {
        pathEdgeSet.add(`${pathIds[i]}->${pathIds[i + 1]}`);
      }

      const getAlpha = n => {
        let a = n.alpha;
        if (dimGroupIds && !dimGroupIds.has(n.id)) a *= 0.35;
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
            labelColor: theme.STRUCT_ROOT_TEXT,
            labelFont: '600 15px Consolas, "Courier New", monospace',
            x: rx - BST_METRICS.structPtrW / 2,
            y: ry - BST_METRICS.structH / 2,
            w: BST_METRICS.structPtrW,
            h: BST_METRICS.structH,
            fill: theme.STRUCT_ROOT_BG,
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
            color: theme.STRUCT_ARROW,
            alpha: ra,
            lineWidth: 2.5,
            head: 13
          });
          dots.push({ x: rx, y: ry, r: 4.2, color: theme.STRUCT_ARROW, alpha: ra });
        }

        nodesToDraw.forEach(n => {
          const alpha = getAlpha(n);
          const isHovered = hoveredRecordId === `node:${n.id}`;
          records.push(compileStructNode(n, theme, showNulls, isHovered, alpha, connectors, dots));
        });

        const compileStructEdge = (n, isPath) => {
          if (n.parentX === undefined || n.parentY === undefined) return;
          const pNode = nodeMap.get(n.parentId);
          const pScale = pNode ? pNode.scale : 1;
          const hw = BST_METRICS.structW / 2;
          const hh = (BST_METRICS.structH / 2) * pScale;
          const gap = BST_METRICS.structCellGap;
          const ptrW = BST_METRICS.structPtrW;
          const leftCenter = -hw + ptrW + gap + ptrW / 2;
          const rightCenter = leftCenter + ptrW + gap;
          const x1 = n.parentX + (n.side === 'L' ? leftCenter : rightCenter) * pScale;
          const y1 = n.parentY;
          const x2 = n.x;
          const y2 = n.y - (BST_METRICS.structH / 2) * n.scale - 3;
          const exitY = y1 + (2 * hh) / 3 + 8 * pScale;
          const edgeAlpha = pNode ? Math.min(getAlpha(n), getAlpha(pNode)) : getAlpha(n);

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
            color: isPath ? theme.PATH_EDGE : theme.STRUCT_ARROW,
            lineWidth: isPath ? 3.6 : 2.5,
            head: 12,
            alpha: edgeAlpha
          });
          dots.push({ x: x1, y: y1, r: 4.2 * pScale, color: theme.STRUCT_ARROW, alpha: edgeAlpha });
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
          const edgeAlpha = pNode ? Math.min(getAlpha(n), getAlpha(pNode)) : getAlpha(n);

          backConnectors.push({
            id: `edge:${n.parentId}->${n.id}`,
            route: 'line',
            x1: n.parentX + ux * rStart,
            y1: n.parentY + uy * rStart,
            x2: n.x - ux * rEnd,
            y2: n.y - uy * rEnd,
            color: isPath ? theme.PATH_EDGE : theme.EDGE,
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

        if (showNulls) {
          nodesToDraw.forEach(n => {
            const baseAlpha = getAlpha(n);
            const emitNull = side => {
              const dir = side === 'L' ? -1 : 1;
              backConnectors.push({
                id: `null:${n.id}:${side}`,
                route: 'nullTick',
                x1: n.x + r * 0.5 * dir,
                y1: n.y + r * 0.8,
                x2: n.x + (r + 8) * dir,
                y2: n.y + r + 15,
                perpSize: 6,
                color: theme.NULL_LINK,
                lineWidth: 2.5,
                alpha: baseAlpha
              });
            };
            if (!n.hasLeft) emitNull('L');
            if (!n.hasRight) emitNull('R');
          });
        }

        nodesToDraw.forEach(n => {
          const alpha = getAlpha(n);
          const isHovered = hoveredRecordId === `node:${n.id}`;
          records.push(compileCircleNode(n, theme, showDH, isHovered, alpha));
        });
      }

      return { guides, backConnectors, records, pointers, connectors, dots, overlays, screenOverlays };
    }
  };

  bst.BSTSceneCompiler = BSTSceneCompiler;
})(globalThis);

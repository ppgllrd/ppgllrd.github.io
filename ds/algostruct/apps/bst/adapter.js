(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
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

  function buildTooltip(n, theme, anchorHalfH) {
    return {
      text: `Value: ${n.val} | Depth: ${n.depth} | Height: ${n.height}`,
      color: theme.PTR_BLUE,
      anchorY: n.y - anchorHalfH
    };
  }

  const BSTSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    buildScene(ctx) {
      const { BST_METRICS, getFloatingPos, halfH, levelHeight, topOffset } = bst;
      const vc = core.visualComponents;
      const std = core.VISUAL_STANDARD;
      const T = std.tree;

      const { snapA, snapB, t, theme, viewOpts, hoveredRecordId, dimGroupIds } = ctx;
      const structView = Boolean(viewOpts?.structView);
      const showNulls = viewOpts?.showNulls !== false;
      const showDH = Boolean(viewOpts?.showDepthHeight);

      const scene = core.createSceneCanvas();

      const activeMeta = (t > 0.5 && snapB ? snapB.meta : snapA?.meta) || {};
      if (activeMeta.sequence && activeMeta.sequence.length > 0) {
        scene.screenOverlays.push({
          kind: 'sequenceRibbon',
          label: 'In-Order:',
          sequence: activeMeta.sequence,
          highlightLast: activeMeta.sequenceHighlightLast !== false
        });
      }

      const hasTree = Boolean(snapA?.state || snapB?.state);
      if (!snapA || !hasTree) {
        if (structView) {
          vc.createTreeRootPointer(theme, scene, {
            id: 'ptr:root',
            cx: 0,
            cy: T.rootDefaultY,
            w: BST_METRICS.structPtrW,
            h: BST_METRICS.structH
          });
        }
        return scene.build();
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

            const activeFloat =
              t > 0.95 ? snapB.meta.floating : snapA.meta?.floating || snapB.meta.floating;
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
          scene.guides.push({ y: d * lvlH + topOff, label: `L${d}` });
        }
      }

      const nodeMap = new Map(nodesToDraw.map(n => [n.id, n]));
      const subtreeGroups = vc.buildSubtreeGroups(nodesToDraw);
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
          const ry = rootNode.y - (BST_METRICS.structH / 2) * rootNode.scale - T.rootOffsetY;
          vc.createTreeRootPointer(theme, scene, {
            id: 'ptr:root',
            arrowId: 'ptr:root:arrow',
            cx: rx,
            cy: ry,
            w: BST_METRICS.structPtrW,
            h: BST_METRICS.structH,
            externalDot: true,
            target: {
              x: rootNode.x,
              y: rootNode.y - (BST_METRICS.structH / 2) * rootNode.scale - 3
            },
            alpha: getAlpha(rootNode)
          });
        }

        nodesToDraw.forEach(n => {
          const alpha = getAlpha(n);
          const isHovered = hoveredRecordId === `node:${n.id}`;
          const nodeActiveNull = activeNull && activeNull.nodeId === n.id ? activeNull : null;
          const isHighlighted = Boolean(n.colorKey);
          const { fill: hiFill, textColor: hiText } = getNodeColors(n.colorKey, theme);
          const valFill = isHighlighted ? hiFill : theme.NODE_VAL_BG;
          const valTextColor = isHighlighted ? hiText : theme.VAL_TEXT;

          const buildNullSide = side =>
            nodeActiveNull && nodeActiveNull.side === side
              ? { isActive: true, color: resolveColorKey(theme, nodeActiveNull.colorKey) }
              : undefined;

          vc.createTreeStructNode(theme, scene, {
            id: `node:${n.id}`,
            entityId: n.id,
            payload: n,
            relatedIds: subtreeGroups.get(n.id),
            x: n.x,
            y: n.y,
            value: n.val,
            scale: n.scale,
            alpha,
            ptrW: BST_METRICS.structPtrW,
            metaW: 0,
            gap: BST_METRICS.structCellGap,
            h: BST_METRICS.structH,
            valGap: BST_METRICS.structValGap,
            valH: BST_METRICS.structValH,
            valFill,
            valTextColor,
            outlineColor: isHighlighted ? valFill : null,
            ringColor: isHovered ? theme.RING_FOCUS : null,
            hasLeft: n.hasLeft,
            hasRight: n.hasRight,
            showNulls,
            leftNull: buildNullSide('L'),
            rightNull: buildNullSide('R'),
            tooltip: buildTooltip(n, theme, BST_METRICS.structH / 2)
          });
        });

        const emitStructEdgeGroup = isPath => {
          nodesToDraw.forEach(n => {
            if (n.parentX === undefined || n.parentY === undefined) return;
            const edgeKey = `${n.parentId}->${n.id}`;
            if (pathEdgeSet.has(edgeKey) !== isPath) return;
            const pNode = nodeMap.get(n.parentId);
            const edgeAlpha = isPath
              ? n.edgeAlpha !== undefined
                ? n.edgeAlpha
                : n.alpha
              : getEdgeAlpha(n, pNode);

            vc.createTreeStructEdge(theme, scene, {
              id: `edge:${edgeKey}`,
              parentX: n.parentX,
              parentY: n.parentY,
              childX: n.x,
              childY: n.y,
              side: n.side,
              pScale: pNode ? pNode.scale : 1,
              cScale: n.scale,
              ptrW: BST_METRICS.structPtrW,
              metaW: 0,
              gap: BST_METRICS.structCellGap,
              h: BST_METRICS.structH,
              color: isPath ? theme.PATH_EDGE : theme.PTR_BLUE,
              lineWidth: isPath ? T.structPathEdgeWidth : T.structEdgeWidth,
              dotColor: theme.PTR_BLUE,
              alpha: edgeAlpha
            });
          });
        };

        emitStructEdgeGroup(false);
        emitStructEdgeGroup(true);
      } else {
        const r = BST_METRICS.nodeRadius;

        const emitCircleEdgeGroup = isPath => {
          nodesToDraw.forEach(n => {
            if (n.parentX === undefined || n.parentY === undefined) return;
            const edgeKey = `${n.parentId}->${n.id}`;
            if (pathEdgeSet.has(edgeKey) !== isPath) return;
            const pNode = nodeMap.get(n.parentId);
            const edgeAlpha = isPath
              ? n.edgeAlpha !== undefined
                ? n.edgeAlpha
                : n.alpha
              : getEdgeAlpha(n, pNode);

            vc.createTreeCircleEdge(theme, scene, {
              id: isPath ? `pathedge:${edgeKey}` : `edge:${edgeKey}`,
              from: { x: n.parentX, y: n.parentY, scale: pNode ? pNode.scale : 1 },
              to: n,
              r,
              variant: isPath ? 'path' : 'normal',
              alpha: edgeAlpha
            });
          });
        };

        emitCircleEdgeGroup(false);
        emitCircleEdgeGroup(true);

        const compileNullSide = (n, side, baseAlpha) => {
          const isActive = Boolean(activeNull && activeNull.nodeId === n.id && activeNull.side === side);
          if (!showNulls && !isActive) return;
          const col = isActive && activeNull ? resolveColorKey(theme, activeNull.colorKey) : theme.PTR_BLUE;
          vc.createTreeNullIndicator(theme, scene, {
            id: `null:${n.id}:${side}`,
            pillId: `nullpill:${n.id}:${side}`,
            x: n.x,
            y: n.y,
            r,
            side,
            isActive,
            color: col,
            alpha: baseAlpha
          });
        };

        nodesToDraw.forEach(n => {
          let baseAlpha = n.alpha;
          if (dimGroupIds && !dimGroupIds.has(n.id)) baseAlpha *= 0.25;
          if (!n.hasLeft) compileNullSide(n, 'L', baseAlpha);
          if (!n.hasRight) compileNullSide(n, 'R', baseAlpha);

          const alpha = getAlpha(n);
          const isHovered = hoveredRecordId === `node:${n.id}`;
          const { fill, textColor } = getNodeColors(n.colorKey, theme);

          const badges = [];
          if (showDH) {
            badges.push(
              {
                x: -r * T.badgeOffsetFactor,
                y: -r * T.badgeOffsetFactor,
                r: T.badgeRadius,
                fill: theme.BADGE_BG,
                stroke: theme.BADGE_DEPTH,
                lineWidth: 1.5,
                text: `${n.depth}`,
                textColor: theme.BADGE_DEPTH,
                font: std.fonts.treeDepthBadge
              },
              {
                x: r * T.badgeOffsetFactor,
                y: -r * T.badgeOffsetFactor,
                r: T.badgeRadius,
                fill: theme.BADGE_BG,
                stroke: theme.PTR_BLUE,
                lineWidth: 1.5,
                text: `${n.height}`,
                textColor: theme.PTR_BLUE,
                font: std.fonts.treeDepthBadge
              }
            );
          }

          vc.createTreeCircleNode(theme, scene, {
            id: `node:${n.id}`,
            entityId: n.id,
            payload: n,
            relatedIds: subtreeGroups.get(n.id),
            x: n.x,
            y: n.y,
            r,
            scale: n.scale,
            alpha,
            fill,
            textColor,
            value: n.val,
            ringColor: isHovered ? theme.RING_FOCUS : null,
            badges,
            tooltip: buildTooltip(n, theme, r)
          });
        });
      }

      vc.createTreeTransfer(theme, scene, {
        nodeHalfH: structView ? hh : BST_METRICS.nodeRadius,
        arrows: arrowsToDraw.map(arr => ({
          ...arr,
          fromNode: nodeMap.get(arr.from),
          toNode: nodeMap.get(arr.to)
        })),
        transfer: transferInfo
          ? {
              ...transferInfo,
              fromNode: nodeMap.get(transferInfo.from),
              toNode: nodeMap.get(transferInfo.to)
            }
          : null
      });

      if (floatingInfo) {
        vc.createTreeFloatingProbe(theme, scene, {
          ...floatingInfo,
          r: BST_METRICS.nodeRadius,
          targetHalfH: hh
        });
      }

      return scene.build();
    }
  });

  bst.BSTSceneCompiler = BSTSceneCompiler;
})(globalThis);

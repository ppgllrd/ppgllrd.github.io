(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const rbtree = (domains.rbtree = domains.rbtree || {});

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

  function getColorKey(meta, id) {
    const key = meta?.highlights?.get(id);
    if (key) return key;
    if ((meta?.processedIds || []).includes(id)) return 'PROCESSED';
    return 'DEFAULT';
  }

  function flattenNodes(snap) {
    const res = [];
    const { layout, metrics } = snap.resolved;
    const trav = (n, p, pPos, side) => {
      if (!n) return;
      const pos = layout.get(n.id);
      const m = metrics.get(n.id) || { depth: 0, height: 1, bh: 0, size: 1, color: n.color };
      res.push({
        id: n.id,
        x: pos.x,
        y: pos.y,
        value: n.value,
        rbColor: n.color,
        colorKey: getColorKey(snap.meta, n.id),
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
        bh: m.bh,
        size: m.size
      });
      trav(n.left, n, pos, 'L');
      trav(n.right, n, pos, 'R');
    };
    trav(snap.state, null, null, null);
    return res;
  }

  function interpolateNodes(snapA, snapB, t, structView) {
    const { getFloatingPos } = rbtree;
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
        const refMetrics = refSnap.resolved.metrics.get(id) || { depth: 0, height: 1, bh: 0, size: 1, color: refNode.color };
        const colorKey = getColorKey(refSnap.meta, id);

        let pX;
        let pY;
        if (dA.pId === dB.pId && dA.pId !== null) {
          const pdA = mapA.get(dA.pId);
          const pdB = mapB.get(dB.pId);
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
          rbColor: refNode.color,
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
          bh: refMetrics.bh,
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
        const mB = snapB.resolved.metrics.get(id) || { depth: 0, height: 1, bh: 0, size: 1, color: dB.node.color };
        const colorKey = getColorKey(snapB.meta, id);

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
          rbColor: dB.node.color,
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
          bh: mB.bh,
          size: mB.size
        });
      } else if (dA && !dB) {
        const mA = snapA.resolved.metrics.get(id) || { depth: 0, height: 1, bh: 0, size: 1, color: dA.node.color };
        result.push({
          id,
          x: dA.x,
          y: dA.y,
          value: dA.node.value,
          rbColor: dA.node.color,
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
          bh: mA.bh,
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

  function resolveCircleColors(theme, rbColor, colorKey) {
    if (!colorKey || colorKey === 'DEFAULT') {
      if (rbColor === rbtree.RED) {
        return {
          fill: theme.RB_RED_BG,
          stroke: theme.RB_RED_BG,
          lineWidth: 0,
          textColor: theme.TEXT_ON_SOLID
        };
      }
      return {
        fill: theme.RB_BLACK_BG,
        stroke: theme.RB_BLACK_BORDER,
        lineWidth: theme.IS_DARK ? 1.5 : 0,
        textColor: theme.TEXT_ON_SOLID
      };
    }

    const fill = resolveColorKey(theme, colorKey);
    let textColor = theme.TEXT_ON_SOLID;
    if (colorKey === 'CHECK') textColor = theme.CHECK_TEXT;
    else if (colorKey === 'CHILD') textColor = theme.CHILD_TEXT;
    else if (colorKey === 'FOUND') textColor = theme.FOUND_TEXT;
    return {
      fill,
      stroke: fill,
      lineWidth: 0,
      textColor
    };
  }

  function resolveStructValColors(theme, colorKey) {
    if (!colorKey || colorKey === 'DEFAULT') {
      return { fill: theme.NODE_VAL_BG, textColor: theme.VAL_TEXT };
    }
    const fill = resolveColorKey(theme, colorKey);
    let textColor = theme.TEXT_ON_SOLID;
    if (colorKey === 'CHECK') textColor = theme.CHECK_TEXT;
    else if (colorKey === 'CHILD') textColor = theme.CHILD_TEXT;
    else if (colorKey === 'FOUND') textColor = theme.FOUND_TEXT;
    return { fill, textColor };
  }

  function buildTooltip(node, theme, hh) {
    const isRed = node.rbColor === rbtree.RED;
    return {
      text: `${isRed ? 'RED' : 'BLACK'} Node | BH: ${node.bh} | H: ${node.height} | D: ${node.depth} | Subtree: ${node.size}`,
      color: isRed ? theme.RB_RED_BG : theme.IS_DARK ? theme.TEXT_DARK : theme.RB_BLACK_BG,
      anchorY: node.y - hh
    };
  }

  function buildColorBadgeSpec(rbColor, theme, std, x, y) {
    const isRed = rbColor === rbtree.RED;
    return {
      x,
      y,
      r: std.tree.badgeRadius,
      fill: isRed ? theme.RB_RED_BG : theme.RB_BLACK_BG,
      stroke: theme.IS_DARK  && rbColor === rbtree.BLACK ? theme.RB_BLACK_BORDER : theme.BADGE_BG, //,theme.BADGE_BG,
      lineWidth: 1.2,
      text: isRed ? 'R' : 'B',
      textColor: theme.TEXT_ON_SOLID,
      font: std.fonts.treeBadge
    };
  }

  function buildBHBadgeSpec(bh, theme, std, x, y) {
    return {
      x,
      y,
      r: std.tree.badgeRadius,
      fill: theme.BADGE_BG,
      stroke: theme.PTR_BLUE,
      lineWidth: 1.2,
      text: String(bh),
      textColor: theme.PTR_BLUE,
      font: std.fonts.treeBadge
    };
  }

  function buildDBBadgeSpec(theme, std, x, y) {
    return {
      x,
      y,
      r: std.tree.badgeRadius + 2.5,
      fill: theme.DELETE,
      stroke: theme.BADGE_BG,
      lineWidth: 1.6,
      text: 'DB',
      textColor: theme.TEXT_ON_SOLID,
      font: std.fonts.treeBadgeSmall
    };
  }

  const RBSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    buildScene(ctx) {
      const { RB_METRICS, getFloatingPos, halfH, halfW, levelHeight, topOffset } = rbtree;
      const vp = core.visualPrimitives;
      const vc = core.visualComponents;
      const std = core.VISUAL_STANDARD;
      const T = std.tree;

      const { snapA, snapB, t, rawMorphProgress, playbackState, theme, viewOpts, hoveredRecordId, dimGroupIds } = ctx;
      const structView = Boolean(viewOpts?.structView);
      const showColorBadges = viewOpts?.showColorBadges !== false;
      const showBH = Boolean(viewOpts?.showBlackHeight);
      const showNulls = viewOpts?.showNulls !== false;

      const scene = core.createSceneCanvas();

      if (!snapA || (!snapA.state && !snapB?.state)) {
        if (structView) {
          vc.createTreeRootPointer(theme, scene, {
            cx: 0,
            cy: T.rootDefaultY,
            w: RB_METRICS.structPtrW,
            h: RB_METRICS.structH
          });
        }
        return scene.build();
      }

      const activeMeta = (snapB && t > 0.5 ? snapB.meta : snapA.meta) || {};
      if (activeMeta.sequence && activeMeta.sequence.length > 0) {
        scene.screenOverlays.push({
          kind: 'sequenceRibbon',
          label: activeMeta.sequenceLabel || 'In-Order:',
          sequence: activeMeta.sequence,
          highlightLast: activeMeta.sequenceHighlightLast !== false
        });
      }

      let nodesToDraw = [];
      let floatingInfo = null;
      let arrowsToDraw = [];
      let transferInfo = null;
      let activeNull = null;
      let pathIds = [];
      let unbalancedPathIds = [];
      let rotationSpec = null;
      let recolorSet = new Set();
      let doubleBlackId = null;
      let doubleBlackNull = null;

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
        pathIds = (t > 0.5 ? snapB.meta?.pathIds : snapA.meta?.pathIds) || [];
        unbalancedPathIds = (t > 0.5 ? snapB.meta.unbalancedPathIds : snapA.meta.unbalancedPathIds) || [];
        recolorSet = new Set((t > 0.5 ? snapB.meta.recolorIds : snapA.meta.recolorIds) || []);
        doubleBlackId = (t > 0.5 ? snapB.meta.doubleBlackId : snapA.meta.doubleBlackId) ?? null;
        doubleBlackNull = (t > 0.5 ? snapB.meta.doubleBlackNull : snapA.meta.doubleBlackNull) || null;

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
        recolorSet = new Set(snapA.meta.recolorIds || []);
        doubleBlackId = snapA.meta.doubleBlackId ?? null;
        doubleBlackNull = snapA.meta.doubleBlackNull || null;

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
          scene.guides.push({ y: d * lvlH + topOff, label: `L${d}` });
        }
      }

      const nodeMap = new Map(nodesToDraw.map(n => [n.id, n]));
      const subtreeGroups = vc.buildSubtreeGroups(nodesToDraw);
      const pathEdgeSet = buildPathEdgeSet(pathIds);
      const unbalancedEdgeSet = buildPathEdgeSet(unbalancedPathIds);

      if (structView) {
        const rootNode = nodesToDraw.find(n => n.parentId === null) || null;
        let rx = 0;
        let ry = T.rootDefaultY;
        let rootAlpha = 1;
        if (rootNode) {
          rx = rootNode.x;
          ry = rootNode.y - (RB_METRICS.structH / 2) * rootNode.scale - T.rootOffsetY;
          rootAlpha = rootNode.alpha;
          if (dimGroupIds && !dimGroupIds.has(rootNode.id)) rootAlpha *= 0.35;
        }

        vc.createTreeRootPointer(theme, scene, {
          id: 'ptr:root',
          arrowId: 'ptr:root->rootNode',
          cx: rx,
          cy: ry,
          w: RB_METRICS.structPtrW,
          h: RB_METRICS.structH,
          externalDot: true,
          target: rootNode
            ? {
                x: rootNode.x,
                y: rootNode.y - (RB_METRICS.structH / 2) * rootNode.scale - 3
              }
            : null,
          alpha: rootAlpha
        });

        nodesToDraw.forEach(n => {
          let nodeAlpha = n.alpha;
          const isHovered = hoveredRecordId === `node:${n.id}`;
          if (dimGroupIds && !dimGroupIds.has(n.id)) nodeAlpha *= 0.35;
          const nodeActiveNull = activeNull && activeNull.nodeId === n.id ? activeNull : null;
          const isHighlighted = Boolean(n.colorKey && n.colorKey !== 'DEFAULT');
          const isRecolored = recolorSet.has(n.id);
          const isDB = doubleBlackId === n.id;
          const isRed = n.rbColor === rbtree.RED;
          const { fill: valFill, textColor: valTextColor } = resolveStructValColors(theme, n.colorKey);
          const badges = [];
          if (showBH) badges.push(buildBHBadgeSpec(n.bh, theme, std, RB_METRICS.structW + 2, -2));
          if (isDB) badges.push(buildDBBadgeSpec(theme, std, -RB_METRICS.structValGap - 14, -RB_METRICS.structH / 2));

          const buildNullSide = side => {
            const isActive = Boolean(nodeActiveNull && nodeActiveNull.side === side);
            return isActive
              ? { isActive: true, color: resolveColorKey(theme, nodeActiveNull.colorKey) }
              : undefined;
          };

          vc.createTreeStructNode(theme, scene, {
            id: `node:${n.id}`,
            entityId: n.id,
            payload: n,
            relatedIds: subtreeGroups.get(n.id),
            x: n.x,
            y: n.y,
            value: n.value,
            scale: n.scale,
            alpha: nodeAlpha,
            ptrW: RB_METRICS.structPtrW,
            metaW: RB_METRICS.structColorW,
            gap: RB_METRICS.structCellGap,
            h: RB_METRICS.structH,
            valGap: RB_METRICS.structValGap,
            valH: RB_METRICS.structValH,
            valFill,
            valTextColor,
            outlineColor: isHighlighted ? valFill : isRecolored ? theme.CHECK_STROKE : isDB ? theme.DELETE : null,
            ringColor: isHovered ? theme.RING_FOCUS : isRecolored ? theme.RING_FOCUS : null,
            metaCell: {
              text: isRed ? 'R' : 'B',
              fill: isRed ? theme.RB_RED_BG : theme.RB_BLACK_BG,
              textColor: theme.TEXT_ON_SOLID,
              font: std.fonts.treeStructMeta
            },
            hasLeft: n.hasLeft,
            hasRight: n.hasRight,
            showNulls,
            leftNull: buildNullSide('L'),
            rightNull: buildNullSide('R'),
            badges,
            tooltip: buildTooltip(n, theme, RB_METRICS.structH / 2)
          });

          if (doubleBlackNull && doubleBlackNull.nodeId === n.id) {
            const dir = doubleBlackNull.side === 'L' ? -1 : 1;
            const dbx = n.x + dir * (RB_METRICS.structW * 0.34);
            const dby = n.y + RB_METRICS.structH / 2 + 24;
            scene.addOverlay(
              vp.flashOverlay('fillRect', {
                id: `rb-db-null-bg:${n.id}:${doubleBlackNull.side}`,
                x: dbx - 14,
                y: dby - 10,
                w: 28,
                h: 20,
                radius: 10,
                fill: theme.DELETE,
                stroke: theme.BADGE_BG,
                lineWidth: 1.5
              })
            );
            scene.addOverlay(
              vp.textLabel({
                id: `rb-db-null-txt:${n.id}:${doubleBlackNull.side}`,
                text: 'DB',
                x: dbx,
                y: dby + 0.5,
                font: `700 10px ${vp.FONT_CODE}`,
                color: theme.TEXT_ON_SOLID,
                align: 'center',
                baseline: 'middle'
              })
            );
          }
        });

        const emitStructEdgeGroup = (filterFn, color, lineWidth, forceAlpha) => {
          nodesToDraw.forEach(n => {
            if (n.parentX === undefined) return;
            const edgeKey = `${n.parentId}->${n.id}`;
            if (!filterFn(edgeKey)) return;
            const pNode = nodeMap.get(n.parentId);
            let edgeAlpha = forceAlpha ?? (n.edgeAlpha !== undefined ? n.edgeAlpha : pNode ? Math.min(n.alpha, pNode.alpha) : n.alpha);
            if (forceAlpha === undefined && color === theme.PTR_BLUE && dimGroupIds && (!dimGroupIds.has(n.id) || !dimGroupIds.has(n.parentId))) {
              edgeAlpha *= 0.25;
            }
            vc.createTreeStructEdge(theme, scene, {
              id: `edge:${edgeKey}`,
              parentX: n.parentX,
              parentY: n.parentY,
              childX: n.x,
              childY: n.y,
              side: n.side,
              pScale: pNode ? pNode.scale : 1,
              cScale: n.scale,
              ptrW: RB_METRICS.structPtrW,
              metaW: RB_METRICS.structColorW,
              gap: RB_METRICS.structCellGap,
              h: RB_METRICS.structH,
              color,
              lineWidth,
              alpha: edgeAlpha
            });
          });
        };

        emitStructEdgeGroup(
          key => !pathEdgeSet.has(key) && !unbalancedEdgeSet.has(key),
          theme.PTR_BLUE,
          T.structEdgeWidth
        );
        if (pathEdgeSet.size > 0) {
          emitStructEdgeGroup(
            key => pathEdgeSet.has(key) && !unbalancedEdgeSet.has(key),
            theme.PATH_EDGE,
            T.structPathEdgeWidth,
            undefined
          );
        }
        if (unbalancedEdgeSet.size > 0) {
          emitStructEdgeGroup(
            key => unbalancedEdgeSet.has(key),
            theme.UNBALANCED_EDGE,
            T.structUnbalancedEdgeWidth,
            1
          );
        }
      } else {
        const r = RB_METRICS.nodeRadius;

        nodesToDraw.forEach(n => {
          if (n.parentX === undefined) return;
          const edgeKey = `${n.parentId}->${n.id}`;
          if (pathEdgeSet.has(edgeKey) || unbalancedEdgeSet.has(edgeKey)) return;
          const pNode = nodeMap.get(n.parentId);
          let edgeAlpha = n.edgeAlpha !== undefined ? n.edgeAlpha : pNode ? Math.min(n.alpha, pNode.alpha) : n.alpha;
          if (dimGroupIds && (!dimGroupIds.has(n.id) || !dimGroupIds.has(n.parentId))) edgeAlpha *= 0.25;
          vc.createTreeCircleEdge(theme, scene, {
            id: `edge:${edgeKey}`,
            from: { x: n.parentX, y: n.parentY, scale: pNode ? pNode.scale : 1 },
            to: n,
            r,
            variant: 'normal',
            alpha: edgeAlpha
          });
        });

        if (pathEdgeSet.size > 0) {
          nodesToDraw.forEach(n => {
            if (n.parentX === undefined) return;
            const edgeKey = `${n.parentId}->${n.id}`;
            if (!pathEdgeSet.has(edgeKey) || unbalancedEdgeSet.has(edgeKey)) return;
            const pNode = nodeMap.get(n.parentId);
            vc.createTreeCircleEdge(theme, scene, {
              id: `pathedge:${edgeKey}`,
              from: { x: n.parentX, y: n.parentY, scale: pNode ? pNode.scale : 1 },
              to: n,
              r,
              variant: 'path',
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
            vc.createTreeCircleEdge(theme, scene, {
              id: `unbedge:${edgeKey}`,
              from: { x: n.parentX, y: n.parentY, scale: pNode ? pNode.scale : 1 },
              to: n,
              r,
              variant: 'unbalanced',
              alpha: 1
            });
          });
        }

        const compileNullSide = (n, side, baseAlpha) => {
          const isActive = Boolean(activeNull && activeNull.nodeId === n.id && activeNull.side === side);
          const isDBNull = Boolean(doubleBlackNull && doubleBlackNull.nodeId === n.id && doubleBlackNull.side === side);
          if (!showNulls && !isActive && !isDBNull) return;
          const col = isDBNull
            ? theme.DELETE
            : isActive && activeNull
              ? resolveColorKey(theme, activeNull.colorKey)
              : theme.PTR_BLUE;
          vc.createTreeNullIndicator(theme, scene, {
            id: `null:${n.id}:${side}`,
            pillId: `nullpill:${n.id}:${side}`,
            x: n.x,
            y: n.y,
            r,
            side,
            isActive: isActive || isDBNull,
            color: col,
            alpha: baseAlpha
          });

          if (isDBNull) {
            const dir = side === 'L' ? -1 : 1;
            const dbx = n.x + dir * (r * 0.98);
            const dby = n.y + r * 1.18 + 14;
            scene.addOverlay(
              vp.flashOverlay('fillRect', {
                id: `rb-db-null-bg:${n.id}:${side}`,
                x: dbx - 13,
                y: dby - 9,
                w: 26,
                h: 18,
                radius: 9,
                fill: theme.DELETE,
                stroke: theme.BADGE_BG,
                lineWidth: 1.5
              })
            );
            scene.addOverlay(
              vp.textLabel({
                id: `rb-db-null-txt:${n.id}:${side}`,
                text: 'DB',
                x: dbx,
                y: dby + 0.5,
                font: `700 9.5px ${vp.FONT_CODE}`,
                color: theme.TEXT_ON_SOLID,
                align: 'center',
                baseline: 'middle'
              })
            );
          }
        };

        nodesToDraw.forEach(n => {
          let baseAlpha = n.alpha;
          if (dimGroupIds && !dimGroupIds.has(n.id)) baseAlpha *= 0.25;
          if (!n.hasLeft) compileNullSide(n, 'L', baseAlpha);
          if (!n.hasRight) compileNullSide(n, 'R', baseAlpha);

          let nodeAlpha = n.alpha;
          const isHovered = hoveredRecordId === `node:${n.id}`;
          const isRecolored = recolorSet.has(n.id);
          const isDB = doubleBlackId === n.id;
          if (dimGroupIds && !dimGroupIds.has(n.id)) nodeAlpha *= 0.35;

          const { fill, stroke, lineWidth, textColor } = resolveCircleColors(theme, n.rbColor, n.colorKey);
          const badges = [];
          if (showColorBadges) {
            badges.push(buildColorBadgeSpec(n.rbColor, theme, std, r * T.badgeOffsetFactor, -r * T.badgeOffsetFactor));
          }
          if (showBH) {
            badges.push(buildBHBadgeSpec(n.bh, theme, std, -r * T.badgeOffsetFactor, -r * T.badgeOffsetFactor));
          }
          if (isDB) {
            badges.push(buildDBBadgeSpec(theme, std, 0, r * 0.92));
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
            alpha: nodeAlpha,
            fill,
            stroke,
            lineWidth,
            textColor,
            value: n.value,
            ringColor: isHovered ? theme.RING_FOCUS : isRecolored ? theme.RING_FOCUS : isDB ? theme.DELETE : null,
            badges,
            tooltip: buildTooltip(n, theme, r)
          });
        });
      }

      if (rotationSpec && rotationSpec.layout && rotationSpec.alpha > 0) {
        vc.createTreeRotationArrow(theme, scene, {
          pivotPos: rotationSpec.layout.get(rotationSpec.pivotId),
          childPos: rotationSpec.layout.get(rotationSpec.childId),
          dir: rotationSpec.dir,
          hw,
          hh,
          alpha: rotationSpec.alpha
        });
      }

      vc.createTreeTransfer(theme, scene, {
        nodeHalfH: structView ? hh : RB_METRICS.nodeRadius,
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
          r: RB_METRICS.nodeRadius,
          targetHalfH: hh
        });
      }

      return scene.build();
    }
  });

  rbtree.RBSceneCompiler = RBSceneCompiler;
})(globalThis);

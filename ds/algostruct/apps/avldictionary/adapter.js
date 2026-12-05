(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const avldict = (domains.avldictionary = domains.avldictionary || {});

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
        key: n.key,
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
    const { getFloatingPos } = avldict;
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
          key: refNode.key,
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
          floatA.key === dB.node.key &&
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
          key: dB.node.key,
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
          key: dA.node.key,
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

  function resolveNodeTextColors(theme, colorKey) {
    const fill = resolveColorKey(theme, colorKey);
    let textColor = theme.TEXT_ON_SOLID;
    let subTextColor = theme.TEXT_ON_SOLID;
    if (!colorKey || colorKey === 'DEFAULT') {
      textColor = theme.VAL_TEXT;
      subTextColor = theme.DICT_VAL_TEXT;
    } else if (colorKey === 'CHECK') {
      textColor = theme.CHECK_TEXT;
      subTextColor = theme.CHECK_TEXT;
    } else if (colorKey === 'CHILD') {
      textColor = theme.CHILD_TEXT;
      subTextColor = theme.CHILD_TEXT;
    } else if (colorKey === 'FOUND') {
      textColor = theme.FOUND_TEXT;
      subTextColor = theme.FOUND_TEXT;
    }
    return { fill, textColor, subTextColor };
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
      text: `${node.key}: "${node.value}" | ${bfText} | H: ${node.height} | D: ${node.depth} | Subtree: ${node.size}`,
      color,
      anchorY: node.y - hh
    };
  }

  function buildBFBadgeSpec(node, theme, std, x, y) {
    const bfColor =
      Math.abs(node.bf) > 1 ? theme.DELETE : node.bf === 0 ? theme.POSITIVE_LABEL : theme.DANGLING;
    return {
      x,
      y,
      r: std.tree.badgeRadius,
      fill: theme.BADGE_BG,
      stroke: bfColor,
      lineWidth: std.tree.badgeBorderWidth,
      text: node.bf > 0 ? `+${node.bf}` : `${node.bf}`,
      textColor: bfColor,
      font: std.fonts.treeBadgeSmall
    };
  }

  const AVLDictSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    buildScene(ctx) {
      const {
        AVLDICT_METRICS,
        getFloatingPos,
        getKeyBoxWidth,
        getValBoxWidth,
        truncateCircleValue,
        truncateStructValue,
        halfH,
        halfW,
        levelHeight,
        topOffset
      } = avldict;
      const vc = core.visualComponents;
      const vp = core.visualPrimitives;
      const std = core.VISUAL_STANDARD;
      const T = std.tree;

      const {
        snapA,
        snapB,
        t,
        rawMorphProgress,
        playbackState,
        theme,
        viewOpts,
        hoveredRecordId,
        dimGroupIds
      } = ctx;
      const structView = Boolean(viewOpts?.structView);
      const showBF = Boolean(viewOpts?.showBalanceFactor);
      const showNulls = Boolean(viewOpts?.showNulls);

      const scene = core.createSceneCanvas();

      if (!snapA || (!snapA.state && !snapB?.state)) {
        if (structView) {
          vc.createTreeRootPointer(theme, scene, {
            cx: 0,
            cy: T.rootDefaultY,
            w: AVLDICT_METRICS.structPtrW,
            h: AVLDICT_METRICS.structH
          });
        }
        return scene.build();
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
              value: activeFloat.key,
              subText: isPillOnly ? undefined : truncateCircleValue(activeFloat.val),
              targetX: posB.targetX,
              targetY: posB.targetY,
              targetVal: activeFloat.targetKey,
              isNullTarget: Boolean(snapB.meta.floating.isNullTarget),
              pillOnly: isPillOnly,
              showDecision: snapB.meta.floating.targetKey !== undefined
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
              value: snapA.meta.floating.key,
              subText: truncateCircleValue(snapA.meta.floating.val),
              targetX: posA.targetX,
              targetY: posA.targetY,
              targetVal: snapA.meta.floating.targetKey,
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
            val: snapB.meta.transfer.label,
            t
          };
        }

        arrowsToDraw = snapB.meta.arrows || [];
        activeNull = (t > 0.5 ? snapB.meta.activeNull : snapA.meta.activeNull) || null;
        pathIds = (t > 0.5 ? snapB.meta?.pathIds : snapA.meta?.pathIds) || [];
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
            const isPillOnly = Boolean(snapA.meta.floating.pillOnly);
            floatingInfo = {
              x: pos.x,
              y: pos.y,
              scale: 0.86,
              alpha: 1,
              value: snapA.meta.floating.key,
              subText: isPillOnly ? undefined : truncateCircleValue(snapA.meta.floating.val),
              targetX: pos.targetX,
              targetY: pos.targetY,
              targetVal: snapA.meta.floating.targetKey,
              isNullTarget: Boolean(snapA.meta.floating.isNullTarget),
              pillOnly: isPillOnly,
              showDecision: snapA.meta.floating.targetKey !== undefined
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
          ry = rootNode.y - (AVLDICT_METRICS.structH / 2) * rootNode.scale - T.rootOffsetY;
          rootAlpha = rootNode.alpha;
          if (dimGroupIds && !dimGroupIds.has(rootNode.id)) rootAlpha *= 0.35;
        }

        vc.createTreeRootPointer(theme, scene, {
          id: 'ptr:root',
          arrowId: 'ptr:root->rootNode',
          cx: rx,
          cy: ry,
          w: AVLDICT_METRICS.structPtrW,
          h: AVLDICT_METRICS.structH,
          externalDot: true,
          target: rootNode
            ? {
                x: rootNode.x,
                y: rootNode.y - (AVLDICT_METRICS.structH / 2) * rootNode.scale - 3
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
          const { fill: keyFill, textColor: keyTextColor, subTextColor } = resolveNodeTextColors(
            theme,
            n.colorKey
          );
          const badges = showBF
            ? [buildBFBadgeSpec(n, theme, std, AVLDICT_METRICS.structW + 2, -2)]
            : [];

          const buildNullSide = side => {
            const isActive = Boolean(nodeActiveNull && nodeActiveNull.side === side);
            return isActive
              ? { isActive: true, color: resolveColorKey(theme, nodeActiveNull.colorKey) }
              : undefined;
          };

          const keyStr = String(n.key);
          const valShown = truncateStructValue(n.value);

          vc.createTreeStructNode(theme, scene, {
            id: `node:${n.id}`,
            entityId: n.id,
            payload: n,
            relatedIds: subtreeGroups.get(n.id),
            x: n.x,
            y: n.y,
            value: keyStr,
            pairValue: {
              keyText: keyStr,
              valText: valShown,
              keyW: getKeyBoxWidth(n.key),
              valW: getValBoxWidth(n.value),
              keyFill,
              keyTextColor,
              valFill: isHighlighted ? keyFill : theme.DICT_VAL_BG,
              valTextColor: isHighlighted ? subTextColor : theme.DICT_VAL_TEXT
            },
            scale: n.scale,
            alpha: nodeAlpha,
            ptrW: AVLDICT_METRICS.structPtrW,
            metaW: AVLDICT_METRICS.structHeightW,
            gap: AVLDICT_METRICS.structCellGap,
            h: AVLDICT_METRICS.structH,
            valGap: AVLDICT_METRICS.structValGap,
            valH: AVLDICT_METRICS.structValH,
            outlineColor: isHighlighted ? keyFill : null,
            ringColor: isHovered ? theme.RING_FOCUS : null,
            metaCell: {
              text: String(n.height),
              fill: theme.STRUCT_META_BG,
              textColor: theme.STRUCT_META_TEXT,
              font: std.fonts.treeStructMeta
            },
            hasLeft: n.hasLeft,
            hasRight: n.hasRight,
            showNulls,
            leftNull: buildNullSide('L'),
            rightNull: buildNullSide('R'),
            badges,
            tooltip: buildTooltip(n, theme, AVLDICT_METRICS.structH / 2)
          });
        });

        const emitStructEdgeGroup = (filterFn, color, lineWidth, forceAlpha) => {
          nodesToDraw.forEach(n => {
            if (n.parentX === undefined) return;
            const edgeKey = `${n.parentId}->${n.id}`;
            if (!filterFn(edgeKey)) return;
            const pNode = nodeMap.get(n.parentId);
            let edgeAlpha =
              forceAlpha ??
              (n.edgeAlpha !== undefined
                ? n.edgeAlpha
                : pNode
                  ? Math.min(n.alpha, pNode.alpha)
                  : n.alpha);
            if (
              forceAlpha === undefined &&
              color === theme.PTR_BLUE &&
              dimGroupIds &&
              (!dimGroupIds.has(n.id) || !dimGroupIds.has(n.parentId))
            ) {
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
              ptrW: AVLDICT_METRICS.structPtrW,
              metaW: AVLDICT_METRICS.structHeightW,
              gap: AVLDICT_METRICS.structCellGap,
              h: AVLDICT_METRICS.structH,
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
        const r = AVLDICT_METRICS.nodeRadius;

        nodesToDraw.forEach(n => {
          if (n.parentX === undefined) return;
          const edgeKey = `${n.parentId}->${n.id}`;
          if (pathEdgeSet.has(edgeKey) || unbalancedEdgeSet.has(edgeKey)) return;
          const pNode = nodeMap.get(n.parentId);
          let edgeAlpha =
            n.edgeAlpha !== undefined ? n.edgeAlpha : pNode ? Math.min(n.alpha, pNode.alpha) : n.alpha;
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

          let nodeAlpha = n.alpha;
          const isHovered = hoveredRecordId === `node:${n.id}`;
          if (dimGroupIds && !dimGroupIds.has(n.id)) nodeAlpha *= 0.35;

          const { fill, textColor, subTextColor } = resolveNodeTextColors(theme, n.colorKey);
          const stroke =
            !n.colorKey || n.colorKey === 'DEFAULT'
              ? theme.NODE_VAL_STROKE
              : n.colorKey === 'CHECK'
                ? theme.CHECK_STROKE
                : fill;
          const keyStr = String(n.key);
          const subStr = truncateCircleValue(n.value);
          const keyFontSize = vp.valueFontSize(keyStr, 15, 'tree');
          const subFontSize = subStr.length <= 4 ? 11.5 : 10;

          const badges = [
            {
              x: r * T.badgeOffsetFactor,
              y: -r * T.badgeOffsetFactor,
              r: T.badgeRadius,
              fill: theme.BADGE_BG,
              stroke: theme.PTR_BLUE,
              lineWidth: 1.2,
              text: String(n.height),
              textColor: theme.PTR_BLUE,
              font: std.fonts.treeBadge
            }
          ];
          if (showBF) {
            badges.push(buildBFBadgeSpec(n, theme, std, -r * T.badgeOffsetFactor, -r * T.badgeOffsetFactor));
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
            textColor,
            value: keyStr,
            font: `700 ${keyFontSize}px ${vp.FONT_VALUE}`,
            subText: subStr,
            subTextColor,
            subFont: `600 ${subFontSize}px ${vp.FONT_VALUE}`,
            dividerColor: theme.CIRCLE_DIVIDER,
            ringColor: isHovered ? theme.RING_FOCUS : null,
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
        nodeHalfH: structView ? hh : AVLDICT_METRICS.nodeRadius,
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
        const keyStr = String(floatingInfo.value ?? '');
        const keyFontSize = vp.valueFontSize(keyStr, 15, 'tree');
        vc.createTreeFloatingProbe(theme, scene, {
          ...floatingInfo,
          r: AVLDICT_METRICS.nodeRadius,
          targetHalfH: hh,
          font: floatingInfo.subText !== undefined ? `700 ${keyFontSize}px ${vp.FONT_VALUE}` : undefined,
          subFont: floatingInfo.subText !== undefined ? `600 10.5px ${vp.FONT_VALUE}` : undefined,
          subTextColor: theme.TEXT_ON_SOLID
        });
      }

      return scene.build();
    }
  });

  avldict.AVLDictSceneCompiler = AVLDictSceneCompiler;
})(globalThis);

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
          const scale = n.scale ?? 1;
          const isHovered =
            hoveredRecordId === `node:${n.id}` ||
            hoveredRecordId === `entry:${n.id}` ||
            hoveredRecordId === `box:key:${n.id}` ||
            hoveredRecordId === `box:val:${n.id}`;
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

          const ptrW = AVLDICT_METRICS.structPtrW;
          const metaW = AVLDICT_METRICS.structHeightW;
          const gap = AVLDICT_METRICS.structCellGap;
          const h = AVLDICT_METRICS.structH;
          const nw = AVLDICT_METRICS.structW;
          const radius = T.structRadius;
          const entryGap = AVLDICT_METRICS.structEntryGap;
          const entryW = AVLDICT_METRICS.structEntryW;
          const entryCellH = AVLDICT_METRICS.structEntryCellH;
          const entryH = AVLDICT_METRICS.structEntryH;
          const entryTopRel = AVLDICT_METRICS.structEntryTopOffset;
          const boxGap = AVLDICT_METRICS.structBoxGap;
          const boxH = AVLDICT_METRICS.structBoxH;

          const relatedIds = subtreeGroups.get(n.id);
          const tooltipSpec = buildTooltip(n, theme, hh);
          const keyStr = String(n.key);
          const valShown = truncateStructValue(n.value);
          const keyW = getKeyBoxWidth(n.key);
          const valW = getValBoxWidth(n.value);

          // Level 1: AVL Node strip [elem (purple) | H (yellow) | left (cyan) | right (cyan)]
          const nodeRec = vp.recordBox({
            id: `node:${n.id}`,
            entityId: n.id,
            payload: n,
            interactive: true,
            shape: 'cells',
            x: n.x - hw * scale,
            y: n.y - hh * scale,
            w: nw,
            h,
            scale,
            alpha: nodeAlpha,
            outlineColor: isHighlighted ? keyFill : null,
            ringColor: isHovered ? theme.RING_FOCUS : null,
            ringPadding: 1.5,
            ringRadius: radius + 1.5,
            cells: [
              vp.pointerCell(theme, {
                offsetX: 0,
                offsetY: 0,
                w: ptrW,
                h,
                radius,
                fill: theme.STRUCT_ELEM_PTR_BG,
                externalDot: true
              }),
              vp.valueCell(theme, {
                offsetX: ptrW + gap,
                offsetY: 0,
                w: metaW,
                h,
                radius,
                fill: theme.STRUCT_META_BG,
                value: String(n.height),
                valueType: 'int',
                textColor: theme.STRUCT_META_TEXT,
                font: std.fonts.treeStructMeta
              }),
              vp.pointerCell(theme, {
                offsetX: ptrW + gap + metaW + gap,
                offsetY: 0,
                w: ptrW,
                h,
                radius,
                fill: theme.NODE_PTR_BG,
                externalDot: true
              }),
              vp.pointerCell(theme, {
                offsetX: ptrW * 2 + metaW + gap * 3,
                offsetY: 0,
                w: ptrW,
                h,
                radius,
                fill: theme.NODE_PTR_BG,
                externalDot: true
              })
            ],
            badges,
            tooltip: tooltipSpec
          });
          nodeRec.relatedIds = relatedIds;
          scene.addRecord(nodeRec);

          // Level 2: Entry struct [keyPtr (top, cyan) / valPtr (bottom, cyan)]
          const entryRightRel = -hw - entryGap;
          const entryLeftRel = entryRightRel - entryW;
          const entryX = n.x + entryLeftRel * scale;
          const entryY = n.y + entryTopRel * scale;

          const entryRec = vp.recordBox({
            id: `entry:${n.id}`,
            entityId: n.id,
            payload: n,
            interactive: true,
            shape: 'cells',
            x: entryX,
            y: entryY,
            w: entryW,
            h: entryH,
            scale,
            alpha: nodeAlpha,
            ringColor: isHovered ? theme.RING_FOCUS : null,
            ringPadding: 1.5,
            ringRadius: radius + 1.5,
            cells: [
              vp.pointerCell(theme, {
                offsetX: 0,
                offsetY: 0,
                w: entryW,
                h: entryCellH,
                radius,
                fill: theme.NODE_PTR_BG,
                externalDot: true
              }),
              vp.pointerCell(theme, {
                offsetX: 0,
                offsetY: entryCellH + gap,
                w: entryW,
                h: entryCellH,
                radius,
                fill: theme.NODE_PTR_BG,
                externalDot: true
              })
            ],
            tooltip: tooltipSpec
          });
          entryRec.relatedIds = relatedIds;
          scene.addRecord(entryRec);

          // Level 3: Key box (green/highlighted) & Value box (amber/highlighted)
          const boxesRightRel = entryLeftRel - boxGap;
          const keyX = n.x + (boxesRightRel - keyW) * scale;
          const keyY = entryY;
          const valX = n.x + (boxesRightRel - valW) * scale;
          const valY = entryY + (entryCellH + gap) * scale;

          const keyFontSize = vp.valueFontSize(keyStr, 15, 'tree');
          const valFontSize = vp.valueFontSize(valShown, 13, 'tree');

          const keyRec = vp.recordBox({
            id: `box:key:${n.id}`,
            entityId: n.id,
            payload: n,
            interactive: true,
            shape: 'cells',
            x: keyX,
            y: keyY,
            w: keyW,
            h: boxH,
            scale,
            alpha: nodeAlpha,
            ringColor: isHovered ? theme.RING_FOCUS : null,
            ringPadding: 1.5,
            ringRadius: radius + 1.5,
            cells: [
              vp.valueCell(theme, {
                offsetX: 0,
                offsetY: 0,
                w: keyW,
                h: boxH,
                radius,
                fill: keyFill,
                value: keyStr,
                valueType: 'int',
                textColor: keyTextColor,
                font: `700 ${keyFontSize}px ${vp.FONT_VALUE}`
              })
            ],
            tooltip: tooltipSpec
          });
          keyRec.relatedIds = relatedIds;
          scene.addRecord(keyRec);

          const valRec = vp.recordBox({
            id: `box:val:${n.id}`,
            entityId: n.id,
            payload: n,
            interactive: true,
            shape: 'cells',
            x: valX,
            y: valY,
            w: valW,
            h: boxH,
            scale,
            alpha: nodeAlpha,
            ringColor: isHovered ? theme.RING_FOCUS : null,
            ringPadding: 1.5,
            ringRadius: radius + 1.5,
            cells: [
              vp.valueCell(theme, {
                offsetX: 0,
                offsetY: 0,
                w: valW,
                h: boxH,
                radius,
                fill: isHighlighted ? keyFill : theme.DICT_VAL_BG,
                value: valShown,
                valueType: 'str',
                textColor: isHighlighted ? subTextColor : theme.DICT_VAL_TEXT,
                font: `600 ${valFontSize}px ${vp.FONT_VALUE}`
              })
            ],
            tooltip: tooltipSpec
          });
          valRec.relatedIds = relatedIds;
          scene.addRecord(valRec);

          if (scale > 0.02 && nodeAlpha > 0.02) {
            const dotR = T.structDotR * scale;
            const elemDotX = n.x + (-hw + ptrW / 2) * scale;
            const entryRightX = n.x + entryRightRel * scale;

            // Node.elem (purple cell) -> Entry struct
            scene.addConnector(
              vp.pointerArrow({
                id: `struct:elem:${n.id}`,
                x1: elemDotX,
                y1: n.y,
                x2: entryRightX,
                y2: n.y,
                color: theme.PTR_BLUE,
                alpha: nodeAlpha,
                lineWidth: T.structElemLineWidth * scale,
                head: T.structElemArrowHead * scale
              })
            );
            scene.addDot(
              vp.pointerDot({
                x: elemDotX,
                y: n.y,
                r: dotR,
                color: theme.PTR_BLUE,
                alpha: nodeAlpha
              })
            );

            // Entry.keyPtr (first cyan pointer) -> Key box
            const entryDotX = entryX + (entryW / 2) * scale;
            const entryKeyDotY = entryY + (entryCellH / 2) * scale;
            const entryValDotY = entryY + (entryCellH + gap + entryCellH / 2) * scale;
            const boxesRightX = n.x + boxesRightRel * scale;

            scene.addConnector(
              vp.pointerArrow({
                id: `struct:entryKey:${n.id}`,
                x1: entryDotX,
                y1: entryKeyDotY,
                x2: boxesRightX,
                y2: entryKeyDotY,
                color: theme.PTR_BLUE,
                alpha: nodeAlpha,
                lineWidth: T.structElemLineWidth * scale,
                head: T.structElemArrowHead * scale
              })
            );
            scene.addDot(
              vp.pointerDot({
                x: entryDotX,
                y: entryKeyDotY,
                r: dotR,
                color: theme.PTR_BLUE,
                alpha: nodeAlpha
              })
            );

            // Entry.valPtr (second cyan pointer) -> Value box
            scene.addConnector(
              vp.pointerArrow({
                id: `struct:entryVal:${n.id}`,
                x1: entryDotX,
                y1: entryValDotY,
                x2: boxesRightX,
                y2: entryValDotY,
                color: theme.PTR_BLUE,
                alpha: nodeAlpha,
                lineWidth: T.structElemLineWidth * scale,
                head: T.structElemArrowHead * scale
              })
            );
            scene.addDot(
              vp.pointerDot({
                x: entryDotX,
                y: entryValDotY,
                r: dotR,
                color: theme.PTR_BLUE,
                alpha: nodeAlpha
              })
            );

            // Null child pointer dots & active null lookup/insert pills
            const handleNullSide = (centerOffsetX, side, hasChild) => {
              if (hasChild) return;
              const isActive = Boolean(nodeActiveNull && nodeActiveNull.side === side);
              if (!showNulls && !isActive) return;
              const cx = n.x + centerOffsetX * scale;
              const nullCol = isActive ? resolveColorKey(theme, nodeActiveNull.colorKey) : theme.PTR_BLUE;
              scene.addDot(
                vp.pointerDot({
                  x: cx,
                  y: n.y,
                  r: (isActive ? T.structActiveDotR : T.structDotR) * scale,
                  color: nullCol,
                  alpha: nodeAlpha
                })
              );
              if (isActive) {
                const pillH = T.nullPillH;
                const pillOffsetY = 5 + pillH / 2;
                scene.addOverlay({
                  id: `nullpill:${n.id}:${side}`,
                  kind: 'pill',
                  x: cx,
                  y: n.y + (hh + pillOffsetY) * scale,
                  h: pillH,
                  padX: T.nullPillPadX,
                  radius: T.nullPillRadius,
                  fill: theme.PILL_BG,
                  stroke: nullCol,
                  lineWidth: 1.4,
                  text: 'null',
                  textColor: nullCol,
                  font: std.fonts.treeNullPill,
                  alpha: nodeAlpha
                });
              }
            };

            const leftCenterRel = -hw + ptrW + gap + metaW + gap + ptrW / 2;
            const rightCenterRel = hw - ptrW / 2;
            handleNullSide(leftCenterRel, 'L', n.hasLeft);
            handleNullSide(rightCenterRel, 'R', n.hasRight);
          }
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
          const stroke = fill;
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

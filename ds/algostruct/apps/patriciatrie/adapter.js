(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const pt = (domains.patriciatrie = domains.patriciatrie || {});

  function indexTree(rootNode, layout) {
    const map = new Map();
    const walk = (n, pId = null, childIdx = 0, childCount = 1) => {
      if (!n) return;
      const pos = layout.get(n.id);
      const keys = pt.sortedChildKeys(n);
      if (pos) {
        map.set(n.id, {
          node: n,
          x: pos.x,
          y: pos.y,
          w: pos.w,
          h: pos.h,
          depth: pos.depth,
          pId,
          childIdx,
          childCount,
          childKeys: keys
        });
      }
      keys.forEach((ch, idx) => walk(n.children[ch], n.id, idx, keys.length));
    };
    walk(rootNode);
    return map;
  }

  function getColorKey(meta, id) {
    const key = meta?.highlights?.get(id) || null;
    if (key) return key;
    if ((meta?.processedIds || []).includes(id)) return 'PROCESSED';
    return null;
  }

  function flatten(snap) {
    const res = [];
    const layout = snap.resolved.layout;
    const meta = snap.meta || {};
    const walk = (n, p, childIdx = 0, childCount = 1) => {
      if (!n) return;
      const pos = layout.get(n.id);
      if (!pos) return;
      const pPos = p ? layout.get(p.id) : null;
      const keys = pt.sortedChildKeys(n);
      res.push({
        id: n.id,
        x: pos.x,
        y: pos.y,
        w: pos.w,
        h: pos.h,
        label: n.label,
        prefix: n.prefix,
        isEnd: Boolean(n.isEnd),
        depth: pos.depth,
        colorKey: getColorKey(meta, n.id),
        scale: 1,
        alpha: 1,
        edgeAlpha: 1,
        parentId: p ? p.id : null,
        parentX: pPos ? pPos.x : undefined,
        parentY: pPos ? pPos.y : undefined,
        parentW: pPos ? pPos.w : 0,
        childIdx,
        childCount,
        childKeys: keys,
        wordCount: pt.collectSubtreeWords(n).length
      });
      keys.forEach((ch, idx) => walk(n.children[ch], n, idx, keys.length));
    };
    walk(snap.state, null, 0, 1);
    return res;
  }

  function interpolate(snapA, snapB, t) {
    const mapA = indexTree(snapA.state, snapA.resolved.layout);
    const mapB = indexTree(snapB.state, snapB.resolved.layout);
    const allIds = new Set([...mapA.keys(), ...mapB.keys()]);
    const result = [];

    allIds.forEach(id => {
      const dA = mapA.get(id);
      const dB = mapB.get(id);

      if (dA && dB) {
        const refSnap = t > 0.5 ? snapB : snapA;
        const refD = t > 0.5 ? dB : dA;
        let pX;
        let pY;
        let pW = 0;
        if (dB.pId !== null) {
          const pdA = mapA.get(dB.pId);
          const pdB = mapB.get(dB.pId);
          if (pdA && pdB) {
            pX = pdA.x + (pdB.x - pdA.x) * t;
            pY = pdA.y + (pdB.y - pdA.y) * t;
            pW = pdA.w + (pdB.w - pdA.w) * t;
          } else if (pdB) {
            pX = pdB.x;
            pY = pdB.y;
            pW = pdB.w;
          }
        }
        result.push({
          id,
          x: dA.x + (dB.x - dA.x) * t,
          y: dA.y + (dB.y - dA.y) * t,
          w: dA.w + (dB.w - dA.w) * t,
          h: dA.h + (dB.h - dA.h) * t,
          label: refD.node.label,
          prefix: refD.node.prefix,
          isEnd: Boolean(refD.node.isEnd),
          depth: refD.depth,
          colorKey: getColorKey(refSnap.meta, id),
          scale: 1,
          alpha: 1,
          edgeAlpha: 1,
          parentId: dB.pId,
          parentX: pX,
          parentY: pY,
          parentW: pW,
          childIdx: dB.childIdx,
          childCount: dB.childCount,
          childKeys: refD.childKeys,
          wordCount: pt.collectSubtreeWords(refD.node).length
        });
      } else if (dB && !dA) {
        const pdA = dB.pId ? mapA.get(dB.pId) : null;
        const pdB = dB.pId ? mapB.get(dB.pId) : null;
        const startX = pdA ? pdA.x : dB.x;
        const startY = pdA ? pdA.y : dB.y - 36;
        result.push({
          id,
          x: startX + (dB.x - startX) * t,
          y: startY + (dB.y - startY) * t,
          w: dB.w,
          h: dB.h,
          label: dB.node.label,
          prefix: dB.node.prefix,
          isEnd: Boolean(dB.node.isEnd),
          depth: dB.depth,
          colorKey: getColorKey(snapB.meta, id),
          scale: 0.4 + 0.6 * t,
          alpha: Math.min(1, t * 1.4),
          edgeAlpha: Math.min(1, t * 1.3),
          parentId: dB.pId,
          parentX: pdA && pdB ? pdA.x + (pdB.x - pdA.x) * t : pdB?.x,
          parentY: pdA && pdB ? pdA.y + (pdB.y - pdA.y) * t : pdB?.y,
          parentW: pdA && pdB ? pdA.w + (pdB.w - pdA.w) * t : pdB?.w || 0,
          childIdx: dB.childIdx,
          childCount: dB.childCount,
          childKeys: dB.childKeys,
          wordCount: pt.collectSubtreeWords(dB.node).length
        });
      } else if (dA && !dB) {
        const pdA = dA.pId ? mapA.get(dA.pId) : null;
        result.push({
          id,
          x: dA.x,
          y: dA.y,
          w: dA.w,
          h: dA.h,
          label: dA.node.label,
          prefix: dA.node.prefix,
          isEnd: Boolean(dA.node.isEnd),
          depth: dA.depth,
          colorKey: 'DELETE',
          scale: Math.max(0.08, 1 - t * 0.8),
          alpha: Math.max(0, 1 - t * 1.25),
          edgeAlpha: Math.max(0, 1 - t * 1.3),
          parentId: dA.pId,
          parentX: pdA?.x,
          parentY: pdA?.y,
          parentW: pdA?.w || 0,
          childIdx: dA.childIdx,
          childCount: dA.childCount,
          childKeys: dA.childKeys,
          wordCount: 0
        });
      }
    });

    return result;
  }

  function getNodeColors(colorKey, isEnd, isRoot, theme) {
    if (colorKey === 'NEW') return { fill: theme.NEW, textColor: theme.TEXT_ON_SOLID };
    if (colorKey === 'VISIT') return { fill: theme.VISIT, textColor: theme.TEXT_ON_SOLID };
    if (colorKey === 'CHECK') return { fill: theme.CHECK, textColor: theme.CHECK_TEXT };
    if (colorKey === 'CHILD') return { fill: theme.CHILD, textColor: theme.CHILD_TEXT };
    if (colorKey === 'PIVOT') return { fill: theme.PIVOT, textColor: theme.TEXT_ON_SOLID };
    if (colorKey === 'FOUND') return { fill: theme.FOUND, textColor: theme.FOUND_TEXT };
    if (colorKey === 'DELETE') return { fill: theme.DELETE, textColor: theme.TEXT_ON_SOLID };
    if (colorKey === 'PROCESSED') return { fill: theme.PROCESSED, textColor: theme.TEXT_ON_SOLID };
    if (isEnd) return { fill: theme.NODE_VAL_BG, textColor: theme.VAL_TEXT };
    if (isRoot) return { fill: theme.NODE_PTR_BG, textColor: theme.PTR_BLUE };
    return { fill: theme.NODE_PTR_BG, textColor: theme.TEXT_DARK };
  }

  function buildTooltip(n, theme, anchorHalfH) {
    const label = n.id === 'root' ? 'Root (∅)' : `Edge "${n.label}"  |  prefix: "${n.prefix}"`;
    return {
      text: `${label}  |  isEnd: ${n.isEnd}  |  depth: ${n.depth}  |  words below: ${n.wordCount}`,
      color: theme.PTR_BLUE,
      anchorY: n.y - anchorHalfH
    };
  }

  function slotDotCenter(parentNode, childIdx, labelCellW) {
    const slotW = pt.METRICS.structSlotW;
    const step = slotW + 4;
    const mapStartX = parentNode.x - parentNode.w / 2 + 40 + labelCellW + 4;
    return {
      x: mapStartX + childIdx * step + slotW / 2,
      y: parentNode.y + 8
    };
  }

  const PatriciaSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    buildScene(ctx) {
      const vp = core.visualPrimitives;
      const vc = core.visualComponents;
      const std = core.VISUAL_STANDARD;
      const { METRICS, getFloatingPos, halfH, levelHeight, topOffset } = pt;

      const { snapA, snapB, t, theme, viewOpts, hoveredRecordId, dimGroupIds } = ctx;
      const structView = Boolean(viewOpts?.structView);
      const showEndBadges = viewOpts?.showEndBadges !== false;
      const showPrefixes = Boolean(viewOpts?.showPrefixes);
      const scene = core.createSceneCanvas();

      if (!snapA || !snapA.state) return scene.build();

      const activeMeta = (t > 0.5 && snapB ? snapB.meta : snapA.meta) || {};
      if (activeMeta.sequence && activeMeta.sequence.length > 0) {
        scene.screenOverlays.push({
          kind: 'sequenceRibbon',
          label: activeMeta.sequenceLabel || 'Words:',
          sequence: activeMeta.sequence,
          highlightLast: activeMeta.sequenceHighlightLast !== false
        });
      }

      const nodesToDraw = snapB ? interpolate(snapA, snapB, t) : flatten(snapA);
      const nodeMap = new Map(nodesToDraw.map(n => [n.id, n]));
      const subtreeGroups = vc.buildSubtreeGroups(nodesToDraw);
      const pathIds = (snapB ? snapB.meta?.pathIds : snapA.meta?.pathIds) || [];
      const crossedEndIds = new Set(activeMeta.crossedEndIds || []);
      const crossedNodeIds = new Set(activeMeta.crossedNodeIds || []);

      const pathEdgeSet = new Set();
      for (let i = 0; i < pathIds.length - 1; i++) {
        pathEdgeSet.add(`${pathIds[i]}->${pathIds[i + 1]}`);
      }

      // Level guides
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

      const r = METRICS.nodeRadius;
      const hh = halfH(structView);

      if (structView) {
        const rootNode = nodeMap.get('root');
        if (rootNode) {
          vc.createTreeRootPointer(theme, scene, {
            id: 'ptr:root',
            arrowId: 'ptr:root:arrow',
            cx: rootNode.x,
            cy: rootNode.y - METRICS.structH / 2 - std.tree.rootOffsetY,
            w: 28,
            h: METRICS.structH,
            externalDot: true,
            target: { x: rootNode.x, y: rootNode.y - METRICS.structH / 2 - 3 },
            alpha: getAlpha(rootNode)
          });
        }

        const labelCellWFor = n => (n.id === 'root' ? 0 : Math.max(38, (n.label || '').length * 9 + 18));

        const emitStructEdges = isPath => {
          nodesToDraw.forEach(n => {
            if (!n.parentId || n.parentX === undefined || n.parentY === undefined) return;
            const edgeKey = `${n.parentId}->${n.id}`;
            if (pathEdgeSet.has(edgeKey) !== isPath) return;
            const pNode = nodeMap.get(n.parentId);
            if (!pNode) return;
            const dot = slotDotCenter(pNode, n.childIdx, labelCellWFor(pNode));
            const targetX = n.x;
            const targetY = n.y - (METRICS.structH / 2) * n.scale - 2;
            const midDrop = 16 + (n.childIdx % 3) * 4;
            const bendY = Math.min(targetY - 12, dot.y + midDrop);
            const edgeAlpha = getEdgeAlpha(n, pNode);

            scene.addConnector(
              vp.connector({
                id: isPath ? `pathedge:${edgeKey}` : `edge:${edgeKey}`,
                route: 'polyline',
                points: [
                  { x: dot.x, y: dot.y },
                  { x: dot.x, y: bendY },
                  { x: targetX, y: bendY },
                  { x: targetX, y: targetY }
                ],
                color: isPath ? theme.PATH_EDGE : theme.PTR_BLUE,
                lineWidth: isPath ? 3.2 : 2.1,
                head: 9,
                showHead: true,
                roundCap: true,
                alpha: edgeAlpha
              })
            );
          });
        };
        emitStructEdges(false);
        emitStructEdges(true);

        nodesToDraw.forEach(n => {
          const alpha = getAlpha(n);
          const isHovered = hoveredRecordId === `node:${n.id}`;
          const { fill: hiFill, textColor: hiText } = getNodeColors(n.colorKey, n.isEnd, n.id === 'root', theme);
          const isHighlighted = Boolean(n.colorKey);
          const sw = n.w;
          const sh = METRICS.structH;
          const leftX = n.x - sw / 2;
          const topY = n.y - sh / 2;
          const keys = n.childKeys || [];
          const labelCellW = labelCellWFor(n);

          const cells = [
            vp.rectCell({
              offsetX: 0,
              offsetY: 0,
              w: sw,
              h: sh,
              radius: 9,
              fill: isHighlighted ? hiFill : theme.PILL_BG,
              stroke: isHighlighted ? hiFill : theme.TRANSPARENT,
              lineWidth: 0
            }),
            vp.rectCell({
              offsetX: 4,
              offsetY: 4,
              w: 32,
              h: sh - 8,
              radius: 6,
              fill: n.isEnd ? theme.NODE_VAL_BG : theme.EMPTY_FILL,
              stroke: theme.TRANSPARENT,
              lineWidth: 0,
              text: n.isEnd ? 'T' : 'F',
              textColor: n.isEnd ? theme.POSITIVE_LABEL : theme.EMPTY_TEXT,
              font: `700 13px ${vp.FONT_CODE}`
            })
          ];

          if (n.id !== 'root') {
            cells.push(
              vp.rectCell({
                offsetX: 40,
                offsetY: 4,
                w: labelCellW,
                h: sh - 8,
                radius: 6,
                fill: theme.SECONDARY_FILL,
                stroke: theme.TRANSPARENT,
                lineWidth: 0,
                text: n.label,
                textColor: theme.SECONDARY_TEXT,
                font: `700 12px ${vp.FONT_CODE}`
              })
            );
          }

          const mapOffsetX = 40 + labelCellW + 4;
          if (keys.length === 0) {
            cells.push(
              vp.rectCell({
                offsetX: mapOffsetX,
                offsetY: 4,
                w: METRICS.structSlotW,
                h: sh - 8,
                radius: 6,
                fill: theme.STRUCT_ELEM_PTR_BG,
                stroke: theme.TRANSPARENT,
                lineWidth: 0,
                text: '∅',
                textColor: theme.TEXT_DARK,
                font: `700 12px ${vp.FONT_CODE}`
              })
            );
          } else {
            keys.forEach((ch, idx) => {
              const ox = mapOffsetX + idx * (METRICS.structSlotW + 4);
              cells.push(
                vp.rectCell({
                  offsetX: ox,
                  offsetY: 4,
                  w: METRICS.structSlotW,
                  h: sh - 8,
                  radius: 6,
                  fill: theme.STRUCT_ELEM_PTR_BG,
                  stroke: theme.TRANSPARENT,
                  lineWidth: 0
                })
              );
            });
          }

          scene.addRecord(
            vp.recordBox({
              id: `node:${n.id}`,
              entityId: n.id,
              payload: { prefix: n.prefix, label: n.label, isEnd: n.isEnd, depth: n.depth, wordCount: n.wordCount },
              relatedIds: subtreeGroups.get(n.id),
              x: leftX,
              y: topY,
              w: sw,
              h: sh,
              alpha,
              ringColor: isHovered ? theme.RING_FOCUS : null,
              ringRadius: 11,
              tooltip: buildTooltip(n, theme, sh / 2),
              cells
            })
          );

          keys.forEach((ch, idx) => {
            const dot = slotDotCenter(n, idx, labelCellW);
            scene.addOverlay(
              vp.textLabel({
                id: `pt-slot-ch:${n.id}:${ch}`,
                text: ch,
                x: dot.x,
                y: n.y - 7,
                font: `700 11.5px ${vp.FONT_CODE}`,
                color: isHighlighted ? hiText : theme.VAL_TEXT,
                align: 'center',
                baseline: 'middle',
                alpha
              })
            );
            scene.addDot(
              vp.pointerDot({
                id: `pt-slot-dot:${n.id}:${ch}`,
                x: dot.x,
                y: dot.y,
                r: 3.4,
                color: theme.PTR_BLUE,
                alpha
              })
            );
          });

          if (crossedEndIds.has(n.id)) {
            scene.addOverlay(vp.flashOverlay('cross', { id: `pt-cross-end:${n.id}`, x: leftX + 6, y: topY + 6, w: 28, h: sh - 12 }));
          }
          if (crossedNodeIds.has(n.id)) {
            scene.addOverlay(vp.flashOverlay('cross', { id: `pt-cross-node:${n.id}`, x: leftX + 2, y: topY + 2, w: sw - 4, h: sh - 4 }));
          }
        });
      } else {
        // Logical view: borderless circles for ∅/1-char labels, borderless rounded stadium capsules for compressed labels!
        const emitLogicalEdges = isPath => {
          nodesToDraw.forEach(n => {
            if (n.parentX === undefined || n.parentY === undefined) return;
            const edgeKey = `${n.parentId}->${n.id}`;
            if (pathEdgeSet.has(edgeKey) !== isPath) return;
            const pNode = nodeMap.get(n.parentId);
            const edgeAlpha = getEdgeAlpha(n, pNode);

            const sx = n.parentX;
            const sy = n.parentY + (pNode && pNode.h ? (pNode.h / 2) * pNode.scale - 2 : r);
            const ex = n.x;
            const ey = n.y - (n.h / 2) * n.scale;

            scene.addBackConnector(
              vp.connector({
                id: isPath ? `pathedge:${edgeKey}` : `edge:${edgeKey}`,
                route: 'line',
                x1: sx,
                y1: sy,
                x2: ex,
                y2: ey,
                color: isPath ? theme.PATH_EDGE : theme.PTR_BLUE,
                lineWidth: isPath ? std.tree.pathEdgeWidth : std.tree.edgeWidth,
                roundCap: isPath,
                alpha: edgeAlpha
              })
            );
          });
        };
        emitLogicalEdges(false);
        emitLogicalEdges(true);

        nodesToDraw.forEach(n => {
          const alpha = getAlpha(n);
          const isHovered = hoveredRecordId === `node:${n.id}`;
          const isRoot = n.id === 'root';
          const { fill, textColor } = getNodeColors(n.colorKey, n.isEnd, isRoot, theme);
          const label = isRoot ? '∅' : n.label;
          const isCircle = isRoot || label.length <= 1;

          const badges = [];
          if (showEndBadges && n.isEnd) {
            badges.push({
              x: isCircle ? r * 0.72 : n.w / 2 - 4,
              y: r * 0.68,
              r: 6.5,
              fill: theme.GREEN,
              stroke: theme.BADGE_BG,
              lineWidth: 1.6,
              text: '•',
              textColor: theme.TEXT_ON_SOLID,
              font: `700 10px ${vp.FONT_CODE}`
            });
          }

          if (isCircle) {
            vc.createTreeCircleNode(theme, scene, {
              id: `node:${n.id}`,
              entityId: n.id,
              payload: { prefix: n.prefix, label: n.label, isEnd: n.isEnd, depth: n.depth, wordCount: n.wordCount },
              relatedIds: subtreeGroups.get(n.id),
              x: n.x,
              y: n.y,
              r,
              scale: n.scale,
              alpha,
              fill,
              stroke: fill,
              lineWidth: 0,
              value: label,
              font: `700 ${isRoot ? 17 : 18}px ${vp.FONT_CODE}`,
              textColor,
              ringColor: isHovered ? theme.RING_FOCUS : null,
              badges,
              tooltip: buildTooltip(n, theme, r)
            });
          } else {
            scene.addRecord({
              id: `node:${n.id}`,
              entityId: n.id,
              interactive: true,
              payload: { prefix: n.prefix, label: n.label, isEnd: n.isEnd, depth: n.depth, wordCount: n.wordCount },
              relatedIds: subtreeGroups.get(n.id),
              x: n.x - n.w / 2,
              y: n.y - n.h / 2,
              w: n.w,
              h: n.h,
              scale: n.scale,
              alpha,
              ringColor: isHovered ? theme.RING_FOCUS : null,
              ringRadius: r + 3,
              ringPadding: 3,
              cells: [
                {
                  offsetX: 0,
                  offsetY: 0,
                  w: n.w,
                  h: n.h,
                  radius: r,
                  fill,
                  stroke: null,
                  lineWidth: 0,
                  text: label,
                  textColor,
                  font: `700 ${label.length >= 6 ? 14 : 16}px ${vp.FONT_CODE}`
                }
              ],
              tooltip: {
                text: buildTooltip(n, theme, r).text,
                color: theme.PTR_BLUE,
                x: n.x,
                y: n.y - r - 10
              }
            });

            if (showEndBadges && n.isEnd) {
              const bx = n.x + (n.w / 2 - 4) * n.scale;
              const by = n.y + r * 0.68 * n.scale;
              scene.addOverlay({
                kind: 'circle',
                x: bx,
                y: by,
                r: 6.5 * n.scale,
                fill: theme.GREEN,
                stroke: theme.BADGE_BG,
                lineWidth: 1.6,
                alpha
              });
            }
          }

          if (showPrefixes && !isRoot) {
            const pText = n.prefix;
            const pw = Math.max(24, pText.length * 7.2 + 10);
            scene.addOverlay(
              vp.flashOverlay('fillRect', {
                id: `pt-pfx-bg:${n.id}`,
                x: n.x - pw / 2,
                y: n.y + r + 5,
                w: pw,
                h: 17,
                radius: 6,
                fill: theme.PILL_BG,
                stroke: theme.PILL_BORDER,
                lineWidth: 1,
                alpha
              })
            );
            scene.addOverlay(
              vp.textLabel({
                id: `pt-pfx:${n.id}`,
                text: pText,
                x: n.x,
                y: n.y + r + 13.5,
                font: `600 10.5px ${vp.FONT_CODE}`,
                color: n.isEnd ? theme.POSITIVE_LABEL : theme.TEXT_MUTED,
                align: 'center',
                baseline: 'middle',
                alpha
              })
            );
          }

          if (crossedEndIds.has(n.id)) {
            const bx = isCircle ? n.x + r * 0.72 : n.x + n.w / 2 - 4;
            scene.addOverlay(vp.flashOverlay('cross', { id: `pt-cross-end:${n.id}`, x: bx - 9, y: n.y + r * 0.68 - 9, w: 18, h: 18 }));
          }
          if (crossedNodeIds.has(n.id)) {
            scene.addOverlay(vp.flashOverlay('cross', { id: `pt-cross-node:${n.id}`, x: n.x - n.w / 2 + 4, y: n.y - r + 4, w: n.w - 8, h: (r - 4) * 2 }));
          }
        });
      }

      // Floating suffix probe pill
      let floatingInfo = null;
      const floatB = snapB ? snapB.meta?.floating : snapA.meta?.floating;
      if (floatB) {
        const resB = snapB ? snapB.resolved : snapA.resolved;
        const posB = getFloatingPos(resB, floatB, structView);
        if (posB) {
          let sx = posB.x;
          let sy = posB.y - 16;
          if (snapB && snapA.meta?.floating) {
            const posA = getFloatingPos(snapA.resolved, snapA.meta.floating, structView);
            if (posA) {
              sx = posA.x;
              sy = posA.y;
            }
          }
          floatingInfo = {
            x: snapB ? sx + (posB.x - sx) * t : posB.x,
            y: snapB ? sy + (posB.y - sy) * t : posB.y,
            label: floatB.label || '',
            isMissing: Boolean(floatB.isMissing),
            isCreating: Boolean(floatB.isCreating)
          };
        }
      }

      if (floatingInfo && floatingInfo.label) {
        const fw = Math.max(44, floatingInfo.label.length * 9 + 20);
        const fh = 26;
        const fill = floatingInfo.isMissing
          ? theme.DELETE
          : floatingInfo.isCreating
            ? theme.NEW
            : theme.WARM_CELL_BG;
        const textColor =
          floatingInfo.isMissing || floatingInfo.isCreating
            ? theme.TEXT_ON_SOLID
            : theme.VAL_TEXT;
        const stroke =
          floatingInfo.isMissing
            ? theme.DELETE
            : floatingInfo.isCreating
              ? theme.NEW
              : theme.WARM_CELL_BORDER;

        scene.addOverlay(
          vp.flashOverlay('fillRect', {
            id: 'pt-probe:bg',
            x: floatingInfo.x - fw / 2,
            y: floatingInfo.y - fh / 2,
            w: fw,
            h: fh,
            radius: 13,
            fill,
            stroke,
            lineWidth: 2
          })
        );
        scene.addOverlay(
          vp.textLabel({
            id: 'pt-probe:txt',
            text: floatingInfo.label,
            x: floatingInfo.x,
            y: floatingInfo.y + 0.5,
            font: `700 13px ${vp.FONT_CODE}`,
            color: textColor,
            align: 'center',
            baseline: 'middle'
          })
        );
      }

      return scene.build({ bounds: (snapB && t > 0.5 ? snapB.resolved : snapA.resolved)?.bounds });
    }
  });

  pt.PatriciaSceneCompiler = PatriciaSceneCompiler;
})(globalThis);

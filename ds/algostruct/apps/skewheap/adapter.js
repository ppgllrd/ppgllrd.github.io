(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const skewheap = (domains.skewheap = domains.skewheap || {});

  function indexForest(roots, layout) {
    const map = new Map();
    const walk = node => {
      if (!node) return;
      const pos = layout.get(node.id);
      if (!pos) return;
      map.set(node.id, {
        node,
        x: pos.x,
        y: pos.y,
        depth: pos.depth,
        rootIndex: pos.rootIndex,
        pId: pos.parentId,
        side: pos.side
      });
      walk(node.left);
      walk(node.right);
    };
    (roots || []).forEach(walk);
    return map;
  }

  function isInactiveInSnap(snap, rootIndex) {
    const focus = snap?.meta?.focusIndices;
    if (!focus) return false;
    return !focus.includes(rootIndex);
  }

  function isOutsideCallInSnap(snap, nodeId) {
    const active = snap?.meta?.activeIds;
    if (!active) return false;
    return !active.has(nodeId);
  }

  function flattenForest(snap) {
    const res = [];
    const layout = snap.resolved.layout;
    const roots = snap.state?.roots || [];
    const meta = snap.meta || {};

    const walk = (n, p, side) => {
      if (!n) return;
      const pos = layout.get(n.id);
      if (!pos) return;
      const pPos = p ? layout.get(p.id) : null;

      res.push({
        id: n.id,
        x: pos.x,
        y: pos.y,
        val: n.val,
        depth: pos.depth,
        isEmptySlot: Boolean(n.isEmptySlot),
        isTree2: Boolean(meta.tree2Ids?.has(n.id)),
        colorKey: meta.highlights?.get(n.id) || null,
        slotLabel: meta.slotLabels?.get(n.id) || null,
        isSwapping: Boolean(meta.swapNodeIds?.has(n.id)),
        inactive: isInactiveInSnap(snap, pos.rootIndex),
        outsideCall: isOutsideCallInSnap(snap, n.id),
        scale: 1,
        alpha: 1,
        parentId: p ? p.id : null,
        parentX: pPos ? pPos.x : undefined,
        parentY: pPos ? pPos.y : undefined,
        side,
        hasLeft: Boolean(n.left),
        hasRight: Boolean(n.right),
        unassignedLeft: Boolean(n.unassignedLeft),
        unassignedRight: Boolean(n.unassignedRight)
      });
      walk(n.left, n, 'L');
      walk(n.right, n, 'R');
    };

    roots.forEach(r => walk(r, null, null));
    return res;
  }

  function interpolateForest(snapA, snapB, t) {
    const mapA = indexForest(snapA.state?.roots, snapA.resolved.layout);
    const mapB = indexForest(snapB.state?.roots, snapB.resolved.layout);

    const result = [];
    const allIds = new Set([...mapA.keys(), ...mapB.keys()]);

    allIds.forEach(id => {
      const dA = mapA.get(id);
      const dB = mapB.get(id);

      if (dA && dB) {
        const x = dA.x + (dB.x - dA.x) * t;
        const y = dA.y + (dB.y - dA.y) * t;
        const refSnap = t > 0.5 ? snapB : snapA;
        const refEntry = t > 0.5 ? dB : dA;
        const refNode = refEntry.node;
        const meta = refSnap.meta || {};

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
          val: refNode.val,
          depth: refEntry.depth,
          isEmptySlot: Boolean(refNode.isEmptySlot),
          isTree2: Boolean(meta.tree2Ids?.has(id)),
          colorKey: meta.highlights?.get(id) || null,
          slotLabel: meta.slotLabels?.get(id) || null,
          isSwapping: Boolean(meta.swapNodeIds?.has(id)),
          inactive: isInactiveInSnap(refSnap, refEntry.rootIndex),
          outsideCall: isOutsideCallInSnap(refSnap, id),
          scale: 1,
          alpha: 1,
          parentId: dB.pId,
          parentX: pX,
          parentY: pY,
          side: dB.side,
          hasLeft: Boolean(refNode.left),
          hasRight: Boolean(refNode.right),
          unassignedLeft: Boolean(refNode.unassignedLeft),
          unassignedRight: Boolean(refNode.unassignedRight)
        });
      } else if (dB && !dA) {
        const refNode = dB.node;
        const metaB = snapB.meta || {};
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
          val: refNode.val,
          depth: dB.depth,
          isEmptySlot: Boolean(refNode.isEmptySlot),
          isTree2: Boolean(metaB.tree2Ids?.has(id)),
          colorKey: metaB.highlights?.get(id) || null,
          slotLabel: metaB.slotLabels?.get(id) || null,
          isSwapping: Boolean(metaB.swapNodeIds?.has(id)),
          inactive: isInactiveInSnap(snapB, dB.rootIndex),
          outsideCall: isOutsideCallInSnap(snapB, id),
          scale: 0.45 + 0.55 * t,
          alpha: Math.min(1, t * 1.4),
          parentId: dB.pId,
          parentX: pX,
          parentY: pY,
          side: dB.side,
          hasLeft: Boolean(refNode.left),
          hasRight: Boolean(refNode.right),
          unassignedLeft: Boolean(refNode.unassignedLeft),
          unassignedRight: Boolean(refNode.unassignedRight)
        });
      } else if (dA && !dB) {
        const refNode = dA.node;
        const metaA = snapA.meta || {};
        let pX;
        let pY;
        if (dA.pId !== null) {
          const pdA = mapA.get(dA.pId);
          if (pdA) {
            pX = pdA.x;
            pY = pdA.y;
          }
        }
        const isEmpty = Boolean(refNode.isEmptySlot);

        result.push({
          id,
          x: dA.x,
          y: dA.y,
          val: refNode.val,
          depth: dA.depth,
          isEmptySlot: isEmpty,
          isTree2: Boolean(metaA.tree2Ids?.has(id)),
          colorKey: isEmpty ? null : 'DELETE',
          slotLabel: metaA.slotLabels?.get(id) || null,
          isSwapping: false,
          inactive: isInactiveInSnap(snapA, dA.rootIndex),
          outsideCall: isOutsideCallInSnap(snapA, id),
          scale: isEmpty ? Math.max(0.4, 1 - t * 0.5) : Math.max(0, 1 - t * 0.85),
          alpha: Math.max(0, 1 - t * (isEmpty ? 1.4 : 1)),
          parentId: dA.pId,
          parentX: pX,
          parentY: pY,
          side: dA.side,
          hasLeft: Boolean(refNode.left),
          hasRight: Boolean(refNode.right),
          unassignedLeft: Boolean(refNode.unassignedLeft),
          unassignedRight: Boolean(refNode.unassignedRight)
        });
      }
    });

    return result;
  }

  function buildTooltip(n, theme, structView) {
    const { SKEW_METRICS, getEmptySlotPointerY, halfH } = skewheap;
    const text = n.isEmptySlot
      ? `Empty Subheap (${n.slotLabel || '∅'})`
      : `Value: ${n.val} | Depth: ${n.depth} | Children: L=${n.hasLeft ? 'yes' : 'null'}, R=${n.hasRight ? 'yes' : 'null'}`;

    let anchorY;
    if (structView && n.isEmptySlot) {
      anchorY = getEmptySlotPointerY(n.y, n.scale) - (SKEW_METRICS.structH / 2) * n.scale;
    } else {
      const hasVisibleTag = Boolean(n.slotLabel && !structView && !n.inactive);
      const extraTop = hasVisibleTag ? 22 : 0;
      const topH = !structView && n.isEmptySlot ? 16 : halfH(structView);
      anchorY = n.y - topH - extraTop;
    }

    return {
      text,
      color: n.isEmptySlot && !structView ? theme.EMPTY_TEXT : theme.PTR_BLUE,
      anchorY
    };
  }

  function resolveNodeColors(n, theme) {
    if (n.inactive) {
      return { fill: theme.INACTIVE_FILL, textColor: theme.TEXT_MUTED, isHighlighted: false };
    }
    if (n.colorKey === 'DELETE') {
      return { fill: theme.DELETE, textColor: theme.TEXT_ON_SOLID, isHighlighted: true };
    }
    if (n.colorKey === 'COMPARE' || n.colorKey === 'MINIMUM') {
      return { fill: theme.CHECK, textColor: theme.CHECK_TEXT, isHighlighted: true };
    }
    if (n.isTree2) {
      return { fill: theme.SECONDARY_FILL, textColor: theme.SECONDARY_TEXT, isHighlighted: false };
    }
    return { fill: theme.NODE_VAL_BG, textColor: theme.VAL_TEXT, isHighlighted: false };
  }

  function emitCircleNode(n, theme, scene, isHovered, alpha, relatedIds) {
    const { SKEW_METRICS } = skewheap;
    const vc = core.visualComponents;
    const std = core.VISUAL_STANDARD;
    const r = SKEW_METRICS.nodeRadius;

    if (n.isEmptySlot) {
      vc.createTreeCircleNode(theme, scene, {
        id: `node:${n.id}`,
        entityId: n.id,
        payload: n,
        emptySlot: true,
        x: n.x,
        y: n.y,
        scale: n.scale,
        alpha,
        stemColor: theme.PTR_BLUE,
        pillText: '∅',
        pillFill: n.inactive ? theme.INACTIVE_FILL : theme.EMPTY_FILL,
        pillStroke: n.inactive ? theme.INACTIVE_EDGE : theme.EMPTY_STROKE,
        pillTextColor: n.inactive ? theme.TEXT_MUTED : theme.EMPTY_TEXT,
        topTag: n.slotLabel
          ? {
              text: n.slotLabel,
              bg: theme.SLOT_TAG_BG,
              textColor: theme.TEXT_ON_SOLID,
              font: std.fonts.treeEmptySlotPill,
              topOffset: 16
            }
          : null,
        hitBoxes: [{ shape: 'rect', x: -24, y: -20, w: 48, h: 48 }],
        tooltip: buildTooltip(n, theme, false)
      });
      return;
    }

    const { fill, textColor } = resolveNodeColors(n, theme);

    vc.createTreeCircleNode(theme, scene, {
      id: `node:${n.id}`,
      entityId: n.id,
      payload: n,
      relatedIds,
      x: n.x,
      y: n.y,
      r,
      scale: n.scale,
      alpha,
      fill,
      stroke: n.inactive ? theme.INACTIVE_STROKE : fill,
      lineWidth: 0,
      textColor,
      value: n.val,
      ringColor: isHovered ? theme.RING_FOCUS : null,
      badges: [],
      topTag:
        n.slotLabel && !n.inactive
          ? {
              text: n.slotLabel,
              bg: theme.SLOT_TAG_BG,
              textColor: theme.TEXT_ON_SOLID,
              font: std.fonts.treeEmptySlotPill,
              topOffset: r
            }
          : null,
      tooltip: buildTooltip(n, theme, false)
    });
  }

  function emitStructNode(n, theme, scene, showNulls, isHovered, alpha, relatedIds) {
    const { SKEW_METRICS, getEmptySlotPointerY } = skewheap;
    const vc = core.visualComponents;

    if (n.isEmptySlot) {
      const label = (n.slotLabel || 'null').replace(' (empty)', '');
      vc.createTreeStructNode(theme, scene, {
        id: `node:${n.id}`,
        entityId: n.id,
        payload: n,
        emptySlot: true,
        x: n.x,
        y: getEmptySlotPointerY(n.y, 1),
        scale: n.scale,
        alpha,
        ptrW: SKEW_METRICS.structPtrW,
        h: SKEW_METRICS.structH,
        ringColor: isHovered ? theme.RING_FOCUS : null,
        slotLabel: label,
        labelColor: n.inactive ? theme.TEXT_MUTED : theme.TEXT_DARK,
        boxFill: n.inactive ? theme.INACTIVE_FILL : theme.NODE_PTR_BG,
        dotColor: n.inactive ? theme.TEXT_MUTED : theme.PTR_BLUE,
        tooltip: buildTooltip(n, theme, true)
      });
      return;
    }

    const { fill: valFill, textColor: valTextColor, isHighlighted } = resolveNodeColors(n, theme);
    const elemCellFill = n.inactive ? theme.INACTIVE_FILL : theme.STRUCT_ELEM_PTR_BG;
    const ptrCellFill = n.inactive ? theme.INACTIVE_FILL : theme.NODE_PTR_BG;
    const arrowColor = n.inactive ? theme.INACTIVE_EDGE : theme.PTR_BLUE;
    const dotColor = n.inactive ? theme.TEXT_MUTED : theme.PTR_BLUE;

    vc.createTreeStructNode(theme, scene, {
      id: `node:${n.id}`,
      entityId: n.id,
      payload: n,
      relatedIds,
      x: n.x,
      y: n.y,
      value: n.val,
      scale: n.scale,
      alpha,
      ptrW: SKEW_METRICS.structPtrW,
      metaW: 0,
      gap: SKEW_METRICS.structCellGap,
      h: SKEW_METRICS.structH,
      valGap: SKEW_METRICS.structValGap,
      valH: SKEW_METRICS.structValH,
      valFill,
      valTextColor,
      elemCellFill,
      ptrCellFill,
      arrowColor,
      dotColor,
      outlineColor: isHighlighted ? valFill : null,
      ringColor: isHovered ? theme.RING_FOCUS : null,
      hasLeft: n.hasLeft,
      hasRight: n.hasRight,
      unassignedLeft: n.unassignedLeft,
      unassignedRight: n.unassignedRight,
      showNulls,
      tooltip: buildTooltip(n, theme, true)
    });
  }

  function emitTreeSwapArrow(theme, scene, spec = {}) {
    const T = core.VISUAL_STANDARD.tree;
    const scale = spec.scale ?? 1;
    const con = {
      id: spec.id || `swap:${spec.entityId ?? 'node'}`,
      route: 'doubleQuadArc',
      cx: spec.x ?? 0,
      cy: spec.y ?? 0,
      halfH: (spec.halfH ?? T.nodeRadius) * scale,
      offsetY: (spec.offsetY ?? 20) * scale,
      span: (spec.span ?? 30) * scale,
      color: spec.color ?? theme.RED,
      lineWidth: spec.lineWidth ?? 3,
      alpha: spec.alpha ?? 1
    };
    scene.addConnector(con, spec.orderBucket ? { bucket: spec.orderBucket } : undefined);
    return con;
  }

  const SkewSceneCompiler = core.semanticScene.createCompiler({
    handlesInterpolation: true,

    buildScene(ctx) {
      const { SKEW_METRICS, getEmptySlotPointerY, levelHeight, topOffset } = skewheap;
      const vc = core.visualComponents;
      const T = core.VISUAL_STANDARD.tree;

      const { snapA, snapB, t, theme, viewOpts, hoveredRecordId, dimGroupIds } = ctx;
      const structView = Boolean(viewOpts?.structView);
      const showNulls = viewOpts?.showNulls !== false;

      const scene = core.createSceneCanvas();

      const hasAnyRoots =
        Boolean(snapA?.state?.roots?.length) || Boolean(snapB?.state?.roots?.length);

      if (!snapA || !hasAnyRoots) {
        if (structView) {
          vc.createTreeRootPointer(theme, scene, {
            id: 'ptr:root',
            cx: 0,
            cy: T.rootDefaultY,
            w: SKEW_METRICS.structPtrW,
            h: SKEW_METRICS.structH
          });
        }
        return scene.build();
      }

      const refSnap = snapB ? (t > 0.5 ? snapB : snapA) : snapA;
      const refMeta = refSnap.meta || {};
      const pathIds = refMeta.pathIds || [];
      const pathEdgeSet = new Set();
      for (let i = 0; i < pathIds.length - 1; i++) {
        pathEdgeSet.add(`${pathIds[i]}->${pathIds[i + 1]}`);
      }

      const nodesToDraw = snapB ? interpolateForest(snapA, snapB, t) : flattenForest(snapA);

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

      const getEffectiveAlpha = n => {
        let a = n.alpha * (n.outsideCall ? 0.25 : 1);
        if (dimGroupIds && !dimGroupIds.has(n.id)) {
          a *= 0.35;
        }
        return a;
      };

      if (structView) {
        const rootNodes = nodesToDraw
          .filter(n => n.parentId === null && !n.isEmptySlot)
          .sort((a, b) => a.x - b.x);

        if (rootNodes.length === 0 && nodesToDraw.length === 0) {
          vc.createTreeRootPointer(theme, scene, {
            id: 'ptr:root',
            cx: 0,
            cy: T.rootDefaultY,
            w: SKEW_METRICS.structPtrW,
            h: SKEW_METRICS.structH
          });
        } else {
          rootNodes.forEach((rn, i) => {
            const label =
              rootNodes.length === 1 ? rn.slotLabel || 'root' : rn.slotLabel || `H${i + 1}`;
            const rx = rn.x;
            const ry = rn.y - (SKEW_METRICS.structH / 2) * rn.scale - T.rootOffsetY;
            vc.createTreeRootPointer(theme, scene, {
              id: `ptr:root:${rn.id}`,
              arrowId: `ptr:arrow:${rn.id}`,
              label,
              labelColor: rn.inactive ? theme.TEXT_MUTED : theme.TEXT_DARK,
              cx: rx,
              cy: ry,
              w: SKEW_METRICS.structPtrW,
              h: SKEW_METRICS.structH,
              fill: rn.inactive ? theme.INACTIVE_FILL : theme.NODE_PTR_BG,
              color: rn.inactive ? theme.INACTIVE_EDGE : theme.PTR_BLUE,
              dotColor: rn.inactive ? theme.TEXT_MUTED : theme.PTR_BLUE,
              externalDot: true,
              target: {
                x: rn.x,
                y: rn.y - (SKEW_METRICS.structH / 2) * rn.scale - 3
              },
              alpha: getEffectiveAlpha(rn)
            });
          });
        }

        nodesToDraw.forEach(n => {
          const alpha = getEffectiveAlpha(n);
          const isHovered = hoveredRecordId === `node:${n.id}`;
          emitStructNode(n, theme, scene, showNulls, isHovered, alpha, subtreeGroups.get(n.id));
          if (n.isSwapping) {
            emitTreeSwapArrow(theme, scene, {
              id: `swap:${n.id}`,
              x: n.x,
              y: n.y,
              halfH: SKEW_METRICS.structH / 2,
              offsetY: 22,
              span: 38,
              scale: n.scale ?? 1,
              alpha
            });
          }
        });

        nodesToDraw.forEach(n => {
          if (n.parentX === undefined) return;
          const pNode = nodeMap.get(n.parentId);
          const edgeAlpha = pNode
            ? Math.min(getEffectiveAlpha(n), getEffectiveAlpha(pNode))
            : getEffectiveAlpha(n);
          const isPathEdge = pathEdgeSet.has(`${n.parentId}->${n.id}`);
          const col = isPathEdge
            ? theme.PATH_EDGE
            : n.inactive
              ? theme.INACTIVE_EDGE
              : theme.PTR_BLUE;

          vc.createTreeStructEdge(theme, scene, {
            id: `edge:${n.parentId}->${n.id}`,
            parentX: n.parentX,
            parentY: n.parentY,
            childX: n.x,
            childY: n.y,
            targetY: n.isEmptySlot
              ? getEmptySlotPointerY(n.y, n.scale) - (SKEW_METRICS.structH / 2) * n.scale - 3
              : undefined,
            side: n.side,
            pScale: pNode ? pNode.scale : 1,
            cScale: n.scale,
            ptrW: SKEW_METRICS.structPtrW,
            metaW: 0,
            gap: SKEW_METRICS.structCellGap,
            h: SKEW_METRICS.structH,
            color: col,
            dotColor: isPathEdge ? theme.PATH_EDGE : n.inactive ? theme.TEXT_MUTED : theme.PTR_BLUE,
            lineWidth: isPathEdge ? T.structPathEdgeWidth : T.structEdgeWidth,
            head: 12,
            alpha: edgeAlpha
          });
        });
      } else {
        const r = SKEW_METRICS.nodeRadius;

        nodesToDraw.forEach(n => {
          if (n.parentX === undefined) return;
          const pNode = nodeMap.get(n.parentId);
          const edgeAlpha = pNode
            ? Math.min(getEffectiveAlpha(n), getEffectiveAlpha(pNode))
            : getEffectiveAlpha(n);
          const isPathEdge = pathEdgeSet.has(`${n.parentId}->${n.id}`);

          vc.createTreeCircleEdge(theme, scene, {
            id: `edge:${n.parentId}->${n.id}`,
            from: { x: n.parentX, y: n.parentY, scale: pNode ? pNode.scale : 1 },
            to: n,
            r,
            variant: isPathEdge ? 'path' : 'normal',
            color: isPathEdge ? theme.PATH_EDGE : n.inactive ? theme.INACTIVE_EDGE : theme.PTR_BLUE,
            alpha: edgeAlpha
          });
        });

        nodesToDraw.forEach(n => {
          if (n.isEmptySlot) return;
          const baseAlpha = getEffectiveAlpha(n);

          const compileCircleChildMarker = (side, unassigned) => {
            if (!unassigned && !showNulls) return;
            const col = n.inactive ? theme.INACTIVE_EDGE : theme.PTR_BLUE;

            if (unassigned) {
              vc.createTreeNullIndicator(theme, scene, {
                id: `unassigned:${n.id}:${side}`,
                x: n.x,
                y: n.y,
                r,
                side,
                unassigned: true,
                spread: 12,
                drop: 20,
                color: col,
                lineWidth: 2.5,
                alpha: baseAlpha
              });
            } else {
              vc.createTreeNullIndicator(theme, scene, {
                id: `null:${n.id}:${side}`,
                x: n.x,
                y: n.y,
                r,
                side,
                isActive: false,
                color: col,
                alpha: baseAlpha
              });
            }
          };

          if (!n.hasLeft) compileCircleChildMarker('L', n.unassignedLeft);
          if (!n.hasRight) compileCircleChildMarker('R', n.unassignedRight);
        });

        nodesToDraw.forEach(n => {
          const alpha = getEffectiveAlpha(n);
          const isHovered = hoveredRecordId === `node:${n.id}`;
          emitCircleNode(n, theme, scene, isHovered, alpha, subtreeGroups.get(n.id));
          if (n.isSwapping) {
            emitTreeSwapArrow(theme, scene, {
              id: `swap:${n.id}`,
              x: n.x,
              y: n.y,
              halfH: r,
              offsetY: 20,
              span: 30,
              scale: n.scale ?? 1,
              alpha
            });
          }
        });
      }

      return scene.build();
    }
  });

  skewheap.SkewSceneCompiler = SkewSceneCompiler;
})(globalThis);

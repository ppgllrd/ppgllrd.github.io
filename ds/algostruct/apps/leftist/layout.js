(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const leftist = (domains.leftist = domains.leftist || {});

  const T = core.VISUAL_STANDARD.tree;
  const vp = core.visualPrimitives;

  const LEFTIST_METRICS = Object.freeze({
    nodeRadius: T.nodeRadius,
    levelHeight: T.levelHeight,
    topOffset: T.topOffset,
    structPtrW: T.structPtrW,
    structWeightW: T.structMetaW,
    structCellGap: T.structCellGap,
    structW: T.structPtrW * 3 + T.structMetaW + T.structCellGap * 3,
    structH: T.structH,
    structValGap: T.structValGap,
    structValMinW: T.structValMinW,
    structValH: T.structValH,
    structLevelHeight: T.structLevelHeight,
    structTopOffset: T.structTopOffset
  });

  function halfW(structView) {
    return structView ? LEFTIST_METRICS.structW / 2 : LEFTIST_METRICS.nodeRadius;
  }

  function halfH(structView) {
    return structView ? LEFTIST_METRICS.structH / 2 : LEFTIST_METRICS.nodeRadius;
  }

  function levelHeight(structView) {
    return structView ? LEFTIST_METRICS.structLevelHeight : LEFTIST_METRICS.levelHeight;
  }

  function topOffset(structView) {
    return structView ? LEFTIST_METRICS.structTopOffset : LEFTIST_METRICS.topOffset;
  }

  function getValBoxWidth(val) {
    return vp.treeStructValWidth(val);
  }

  function getEmptySlotPointerY(nodeY, scale = 1) {
    return nodeY - (LEFTIST_METRICS.structH / 2) * scale - T.rootOffsetY;
  }

  function calculateForestLayout(roots, rootDepths, structView) {
    const layout = new Map();
    if (!roots || roots.length === 0) return layout;

    let counter = 0;
    const spacingX = structView ? T.structSpacingX : LEFTIST_METRICS.nodeRadius * T.circleSpacingFactor;
    const lvlH = levelHeight(structView);
    const topOff = topOffset(structView);

    const traverse = (node, depth, rootIndex, parentId, side) => {
      if (!node) return;
      traverse(node.left, depth + 1, rootIndex, node.id, 'L');
      layout.set(node.id, {
        x: counter * spacingX,
        y: topOff + depth * lvlH,
        depth,
        rootIndex,
        parentId,
        side,
        val: node.val,
        isEmptySlot: Boolean(node.isEmptySlot),
        leftWeight: node.left ? node.left.weight : 0,
        rightWeight: node.right ? node.right.weight : 0
      });
      counter++;
      traverse(node.right, depth + 1, rootIndex, node.id, 'R');
    };

    roots.forEach((rootNode, idx) => {
      const baseDepth = rootDepths[idx] !== undefined ? rootDepths[idx] : 0;
      traverse(rootNode, baseDepth, idx, null, null);
      counter += 1;
    });

    return layout;
  }

  function getBoundsFromLayout(layout, structView, filterRootIndices = null) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let hasNodes = false;
    const filterSet = filterRootIndices ? new Set(filterRootIndices) : null;
    const hw = halfW(structView);
    const hh = halfH(structView);

    layout.forEach(pos => {
      if (filterSet && !filterSet.has(pos.rootIndex)) return;
      hasNodes = true;
      if (structView) {
        if (pos.isEmptySlot) {
          minX = Math.min(minX, pos.x - 66);
          maxX = Math.max(maxX, pos.x + LEFTIST_METRICS.structPtrW / 2 + 10);
          minY = Math.min(minY, pos.y - hh - 88);
          maxY = Math.max(maxY, pos.y - hh - 20);
        } else {
          const extLeft = LEFTIST_METRICS.structValGap + getValBoxWidth(pos.val) + 6;
          minX = Math.min(minX, pos.x - hw - extLeft);
          maxX = Math.max(maxX, pos.x + hw);
          minY = Math.min(minY, pos.y - hh);
          maxY = Math.max(maxY, pos.y + hh + 56);
          if (pos.parentId === null) {
            minY = Math.min(minY, pos.y - hh - 88);
            minX = Math.min(minX, pos.x - 66);
          }
        }
      } else {
        minX = Math.min(minX, pos.x - 46);
        maxX = Math.max(maxX, pos.x + 46);
        minY = Math.min(minY, pos.y - 52);
        maxY = Math.max(maxY, pos.y + 46);
      }
    });

    return { minX, maxX, minY, maxY, hasNodes };
  }

  const LeftistLayout = {
    resolve(snapshot, viewOpts) {
        const structView = Boolean(viewOpts?.structView);
        const roots = snapshot.state?.roots || [];
        const rootDepths = snapshot.state?.rootDepths || [];

        const layout = calculateForestLayout(
          roots,
          rootDepths,
          structView
        );

        const bounds = getBoundsFromLayout(
          layout,
          structView,
          null
        );

        const focusIndices =
          snapshot.meta?.focusIndices || null;

        const focusBounds = focusIndices
          ? getBoundsFromLayout(
              layout,
              structView,
              focusIndices
            )
          : bounds;

        return {
          layout,
          bounds,
          focusBounds,
          structView
        };
      },

    defaultCamera(viewWidth) {
      return { scale: 1, x: viewWidth / 2, y: 65 };
    },

    getBounds(resolved, _viewOpts, snap) {
      const b = resolved.bounds;
      if (!b || !b.hasNodes) return b || { minX: -200, maxX: 200, minY: 0, maxY: 300, hasNodes: false };
      const shouldFit = Boolean(snap?.meta?.shouldFit);
      return { ...b, centerVertically: shouldFit };
    },

    getFocusBounds(resolved, _viewOpts, snap) {
      const b = resolved.focusBounds || resolved.bounds;
      if (!b || !b.hasNodes) return b || { minX: -200, maxX: 200, minY: 0, maxY: 300, hasNodes: false };
      const shouldFit = Boolean(snap?.meta?.shouldFit);
      const hasFocus = Boolean(snap?.meta?.focusIndices);
      return { ...b, centerVertically: shouldFit || hasFocus };
    },

    mergeBounds(b1, b2) {
      if (!b1 || !b1.hasNodes) return b2 || { minX: -200, maxX: 200, minY: 0, maxY: 300, hasNodes: false };
      if (!b2 || !b2.hasNodes) return b1;
      return {
        minX: Math.min(b1.minX, b2.minX),
        maxX: Math.max(b1.maxX, b2.maxX),
        minY: Math.min(b1.minY, b2.minY),
        maxY: Math.max(b1.maxY, b2.maxY),
        hasNodes: true,
        centerVertically: Boolean(b1.centerVertically || b2.centerVertically)
      };
    },

    getRelatedIds(domainState, entityId) {
      if (entityId === null || entityId === undefined || !domainState?.roots) return null;
      const findTarget = n => {
        if (!n) return null;
        if (n.id === entityId) return n;
        return findTarget(n.left) || findTarget(n.right);
      };

      let target = null;
      for (const r of domainState.roots) {
        target = findTarget(r);
        if (target) break;
      }
      if (!target || target.isEmptySlot) return null;

      const set = new Set();
      const collect = n => {
        if (!n) return;
        set.add(n.id);
        collect(n.left);
        collect(n.right);
      };
      collect(target);
      return set;
    }
  };

  leftist.LEFTIST_METRICS = LEFTIST_METRICS;
  leftist.halfW = halfW;
  leftist.halfH = halfH;
  leftist.levelHeight = levelHeight;
  leftist.topOffset = topOffset;
  leftist.getValBoxWidth = getValBoxWidth;
  leftist.getEmptySlotPointerY = getEmptySlotPointerY;
  leftist.LeftistLayout = LeftistLayout;
})(globalThis);

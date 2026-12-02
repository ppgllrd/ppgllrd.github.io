(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const maxiphobic = (domains.maxiphobic = domains.maxiphobic || {});

  const MAXI_METRICS = Object.freeze({
    nodeRadius: 28,
    levelHeight: 76,
    topOffset: 65,
    structPtrW: 18,
    structWeightW: 30,
    structCellGap: 1.5,
    structW: 18 * 3 + 30 + 1.5 * 3,
    structH: 40,
    structValGap: 22,
    structValMinW: 34,
    structValH: 40,
    structLevelHeight: 104,
    structTopOffset: 112
  });

  function halfW(structView) {
    return structView ? MAXI_METRICS.structW / 2 : MAXI_METRICS.nodeRadius;
  }

  function halfH(structView) {
    return structView ? MAXI_METRICS.structH / 2 : MAXI_METRICS.nodeRadius;
  }

  function levelHeight(structView) {
    return structView ? MAXI_METRICS.structLevelHeight : MAXI_METRICS.levelHeight;
  }

  function topOffset(structView) {
    return structView ? MAXI_METRICS.structTopOffset : MAXI_METRICS.topOffset;
  }

  function getValBoxWidth(val) {
    return Math.max(MAXI_METRICS.structValMinW, String(val).length * 10 + 14);
  }

  function getEmptySlotPointerY(nodeY, scale = 1) {
    return nodeY - (MAXI_METRICS.structH / 2) * scale - 58;
  }

  function calculateForestLayout(roots, rootDepths, structView) {
    const layout = new Map();
    if (!roots || roots.length === 0) return layout;

    let counter = 0;
    const spacingX = structView ? 162 : MAXI_METRICS.nodeRadius * 2.65;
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
          maxX = Math.max(maxX, pos.x + MAXI_METRICS.structPtrW / 2 + 10);
          minY = Math.min(minY, pos.y - hh - 88);
          maxY = Math.max(maxY, pos.y - hh - 20);
        } else {
          const extLeft = MAXI_METRICS.structValGap + getValBoxWidth(pos.val) + 6;
          minX = Math.min(minX, pos.x - hw - extLeft);
          maxX = Math.max(maxX, pos.x + hw);
          minY = Math.min(minY, pos.y - hh);
          maxY = Math.max(maxY, pos.y + hh + 24);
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

  const MaxiphobicLayout = {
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

    getBounds(resolved, _viewOpts, snap) {
      const b = resolved.bounds;

      if (!b || !b.hasNodes) {
        return (
          b || {
            minX: -200,
            maxX: 200,
            minY: 0,
            maxY: 300,
            hasNodes: false
          }
        );
      }

      const shouldFit = Boolean(snap?.meta?.shouldFit);

      return {
        ...b,
        centerVertically: shouldFit
      };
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

  maxiphobic.MAXI_METRICS = MAXI_METRICS;
  maxiphobic.halfW = halfW;
  maxiphobic.halfH = halfH;
  maxiphobic.levelHeight = levelHeight;
  maxiphobic.topOffset = topOffset;
  maxiphobic.getValBoxWidth = getValBoxWidth;
  maxiphobic.getEmptySlotPointerY = getEmptySlotPointerY;
  maxiphobic.MaxiphobicLayout = MaxiphobicLayout;
})(globalThis);

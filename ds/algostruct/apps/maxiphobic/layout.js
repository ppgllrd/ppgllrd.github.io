(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const maxiphobic = (domains.maxiphobic = domains.maxiphobic || {});

  const T = core.VISUAL_STANDARD.tree;
  const vp = core.visualPrimitives;

  const MAXI_METRICS = Object.freeze({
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
    return vp.treeStructValWidth(val);
  }

  function getEmptySlotPointerY(nodeY, scale = 1) {
    return nodeY - (MAXI_METRICS.structH / 2) * scale - T.rootOffsetY;
  }

  function calculateForestLayout(roots, rootDepths, structView) {
    const layout = new Map();
    if (!roots || roots.length === 0) return layout;

    let counter = 0;
    const spacingX = structView ? T.structSpacingX : MAXI_METRICS.nodeRadius * T.circleSpacingFactor;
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
        minX = Math.min(minX, pos.x - 52);
        maxX = Math.max(maxX, pos.x + 52);
        minY = Math.min(minY, pos.y - 56);
        maxY = Math.max(maxY, pos.y + 76);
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

    cameraPolicy: {
      profile: 'centered',
      emptyAnchorY: 65,
      padY: 104,
      padX: 84,
      rightSafePad: 40,
      bottomSafePad: 40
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

      const shouldFit = Boolean(snap?.shouldFit ?? snap?.meta?.shouldFit);

      return {
        ...b,
        centerVertically: shouldFit
      };
    },

    getFocusBounds(resolved, _viewOpts, snap) {
      const b = resolved.focusBounds || resolved.bounds;
      if (!b || !b.hasNodes) return b || { minX: -200, maxX: 200, minY: 0, maxY: 300, hasNodes: false };
      const shouldFit = Boolean(snap?.shouldFit ?? snap?.meta?.shouldFit);
      const hasFocus = Boolean(snap?.meta?.focusIndices);
      return { ...b, centerVertically: shouldFit || hasFocus };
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

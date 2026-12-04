(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const avl = (domains.avl = domains.avl || {});

  const T = core.VISUAL_STANDARD.tree;
  const vp = core.visualPrimitives;

  const AVL_METRICS = Object.freeze({
    nodeRadius: T.nodeRadius,
    levelHeight: T.levelHeight,
    topOffset: T.topOffset,
    structPtrW: T.structPtrW,
    structHeightW: T.structMetaW,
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
    return structView ? AVL_METRICS.structW / 2 : AVL_METRICS.nodeRadius;
  }

  function halfH(structView) {
    return structView ? AVL_METRICS.structH / 2 : AVL_METRICS.nodeRadius;
  }

  function levelHeight(structView) {
    return structView ? AVL_METRICS.structLevelHeight : AVL_METRICS.levelHeight;
  }

  function topOffset(structView) {
    return structView ? AVL_METRICS.structTopOffset : AVL_METRICS.topOffset;
  }

  function getValBoxWidth(val) {
    return vp.treeStructValWidth(val);
  }

  function getFloatingPos(resolved, floating, structView) {
    if (!floating) return null;
    const targetPos = resolved.layout.get(floating.targetId);
    if (!targetPos) return null;
    const hh = halfH(structView);

    if (floating.pillOnly) {
      return {
        x: targetPos.x,
        y: targetPos.y - hh - 18,
        targetX: targetPos.x,
        targetY: targetPos.y
      };
    }

    if (floating.isNullTarget) {
      const dir = floating.side === 'L' ? -1 : 1;
      return {
        x: targetPos.x + dir * (structView ? 64 : 44),
        y: targetPos.y + (structView ? 92 : 88),
        targetX: targetPos.x,
        targetY: targetPos.y
      };
    }

    return {
      x: targetPos.x,
      y: targetPos.y - (structView ? hh + 46 : AVL_METRICS.nodeRadius * 2.15),
      targetX: targetPos.x,
      targetY: targetPos.y
    };
  }

  function computeBounds(rootNode, layout, structView) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let hasNodes = false;
    const hw = halfW(structView);
    const hh = halfH(structView);

    const walk = (node, isRoot) => {
      if (!node) return;
      const pos = layout.get(node.id);
      if (pos) {
        hasNodes = true;
        const extLeft = structView ? AVL_METRICS.structValGap + getValBoxWidth(node.value) + 6 : 0;
        minX = Math.min(minX, pos.x - hw - extLeft);
        maxX = Math.max(maxX, pos.x + hw);
        minY = Math.min(minY, pos.y - hh);
        maxY = Math.max(maxY, pos.y + hh);

        if (isRoot) {
          if (structView) {
            minY = Math.min(minY, pos.y - hh - 88);
          } else {
            minY = Math.min(minY, pos.y - hh - 34);
          }
        }
      }
      walk(node.left, false);
      walk(node.right, false);
    };

    walk(rootNode, true);
    return { minX, maxX, minY, maxY, hasNodes };
  }

  const AVLLayout = {
    getCacheKey(snapshot) {
      return snapshot.state;
    },

    resolve(snapshot, viewOpts) {
      const rootNode = snapshot.state;
      const structView = Boolean(viewOpts.structView);
      const layout = new Map();
      const metrics = new Map();

      if (!rootNode) {
        return { layout, metrics, bounds: { minX: -200, maxX: 200, minY: 0, maxY: 300, hasNodes: false } };
      }

      let order = 0;
      const spacingX = structView ? T.structSpacingX : AVL_METRICS.nodeRadius * T.circleSpacingFactor;
      const lvlH = levelHeight(structView);
      const topOff = topOffset(structView);

      const traverse = (node, depth) => {
        if (!node) return { size: 0 };
        const l = traverse(node.left, depth + 1);
        layout.set(node.id, {
          x: order * spacingX,
          y: depth * lvlH + topOff
        });
        order++;
        const r = traverse(node.right, depth + 1);

        const bf = (node.left ? node.left.height : 0) - (node.right ? node.right.height : 0);
        const size = 1 + l.size + r.size;
        metrics.set(node.id, { depth, height: node.height, bf, size });
        return { size };
      };
      traverse(rootNode, 0);

      const offset = ((order > 0 ? order - 1 : 0) * spacingX) / 2;
      layout.forEach(pos => {
        pos.x -= offset;
      });

      const bounds = computeBounds(rootNode, layout, structView);
      return { layout, metrics, bounds };
    },

    getBounds(resolved) {
      return resolved.bounds;
    },

    mergeBounds(b1, b2) {
      if (!b1 || !b1.hasNodes) return b2 || { minX: -200, maxX: 200, minY: 0, maxY: 300, hasNodes: false };
      if (!b2 || !b2.hasNodes) return b1;
      return {
        minX: Math.min(b1.minX, b2.minX),
        maxX: Math.max(b1.maxX, b2.maxX),
        minY: Math.min(b1.minY, b2.minY),
        maxY: Math.max(b1.maxY, b2.maxY),
        hasNodes: true
      };
    },

    getRelatedIds(rootNode, entityId) {
      if (entityId === null || entityId === undefined || !rootNode) return null;
      const nodeId = Number(entityId);
      const findTarget = n => {
        if (!n) return null;
        if (n.id === nodeId) return n;
        return findTarget(n.left) || findTarget(n.right);
      };
      const target = findTarget(rootNode);
      if (!target) return null;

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

  avl.AVL_METRICS = AVL_METRICS;
  avl.halfW = halfW;
  avl.halfH = halfH;
  avl.levelHeight = levelHeight;
  avl.topOffset = topOffset;
  avl.getValBoxWidth = getValBoxWidth;
  avl.getFloatingPos = getFloatingPos;
  avl.AVLLayout = AVLLayout;
})(globalThis);

(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const treap = (domains.treap = domains.treap || {});

  const T = core.VISUAL_STANDARD.tree;
  const vp = core.visualPrimitives;

  const TREAP_METRICS = Object.freeze({
    nodeRadius: T.nodeRadius,
    levelHeight: T.levelHeight,
    topOffset: T.topOffset,
    structPtrW: T.structPtrW,
    structPrioW: T.structMetaW,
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
    return structView ? TREAP_METRICS.structW / 2 : TREAP_METRICS.nodeRadius;
  }

  function halfH(structView) {
    return structView ? TREAP_METRICS.structH / 2 : TREAP_METRICS.nodeRadius;
  }

  function levelHeight(structView) {
    return structView ? TREAP_METRICS.structLevelHeight : TREAP_METRICS.levelHeight;
  }

  function topOffset(structView) {
    return structView ? TREAP_METRICS.structTopOffset : TREAP_METRICS.topOffset;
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
      y: targetPos.y - (structView ? hh + 46 : TREAP_METRICS.nodeRadius * 2.15),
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
        const extLeft = structView ? TREAP_METRICS.structValGap + getValBoxWidth(node.value) + 6 : 0;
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

  const TreapLayout = {
    resolve(snapshot, viewOpts) {
      const rootNode = snapshot.state;
      const structView = Boolean(viewOpts?.structView);
      const layout = new Map();
      const metrics = new Map();

      if (!rootNode) {
        return { layout, metrics, bounds: { minX: -200, maxX: 200, minY: 0, maxY: 300, hasNodes: false } };
      }

      let order = 0;
      const spacingX = structView ? T.structSpacingX : TREAP_METRICS.nodeRadius * T.circleSpacingFactor;
      const lvlH = levelHeight(structView);
      const topOff = topOffset(structView);

      const traverse = (node, depth) => {
        if (!node) return 0;
        const lSize = traverse(node.left, depth + 1);
        layout.set(node.id, {
          x: order * spacingX,
          y: depth * lvlH + topOff
        });
        order++;
        const rSize = traverse(node.right, depth + 1);

        const size = 1 + lSize + rSize;
        metrics.set(node.id, { depth, height: node.height, priority: node.priority, size });
        return size;
      };
      traverse(rootNode, 0);

      const offset = ((order > 0 ? order - 1 : 0) * spacingX) / 2;
      layout.forEach(pos => {
        pos.x -= offset;
      });

      const bounds = computeBounds(rootNode, layout, structView);
      return { layout, metrics, bounds };
    },

    cameraPolicy: { profile: 'centered' },

    getBounds(resolved) {
      return resolved.bounds;
    }
  };

  treap.TREAP_METRICS = TREAP_METRICS;
  treap.halfW = halfW;
  treap.halfH = halfH;
  treap.levelHeight = levelHeight;
  treap.topOffset = topOffset;
  treap.getValBoxWidth = getValBoxWidth;
  treap.getFloatingPos = getFloatingPos;
  treap.TreapLayout = TreapLayout;
})(globalThis);

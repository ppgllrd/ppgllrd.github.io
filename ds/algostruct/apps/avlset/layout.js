(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const avlset = (domains.avlset = domains.avlset || {});

  const T = core.VISUAL_STANDARD.tree;
  const vp = core.visualPrimitives;

  const AVLSET_METRICS = Object.freeze({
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
    return structView ? AVLSET_METRICS.structW / 2 : AVLSET_METRICS.nodeRadius;
  }

  function halfH(structView) {
    return structView ? AVLSET_METRICS.structH / 2 : AVLSET_METRICS.nodeRadius;
  }

  function levelHeight(structView) {
    return structView ? AVLSET_METRICS.structLevelHeight : AVLSET_METRICS.levelHeight;
  }

  function topOffset(structView) {
    return structView ? AVLSET_METRICS.structTopOffset : AVLSET_METRICS.topOffset;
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
      y: targetPos.y - (structView ? hh + 46 : AVLSET_METRICS.nodeRadius * 2.15),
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
        const extLeft = structView ? AVLSET_METRICS.structValGap + getValBoxWidth(node.value) + 6 : 0;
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

  const AVLSetLayout = {
    resolve(snapshot, viewOpts) {
      const rootNode = snapshot.state;
      const structView = Boolean(viewOpts.structView);
      const layout = new Map();
      const metrics = new Map();

      if (!rootNode) {
        return { layout, metrics, bounds: { minX: -200, maxX: 200, minY: 0, maxY: 300, hasNodes: false } };
      }

      let order = 0;
      const spacingX = structView ? T.structSpacingX : AVLSET_METRICS.nodeRadius * T.circleSpacingFactor;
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

    cameraPolicy: { profile: 'centered' },

    getBounds(resolved) {
      return resolved.bounds;
    }
  };

  avlset.AVLSET_METRICS = AVLSET_METRICS;
  avlset.halfW = halfW;
  avlset.halfH = halfH;
  avlset.levelHeight = levelHeight;
  avlset.topOffset = topOffset;
  avlset.getValBoxWidth = getValBoxWidth;
  avlset.getFloatingPos = getFloatingPos;
  avlset.AVLSetLayout = AVLSetLayout;
})(globalThis);

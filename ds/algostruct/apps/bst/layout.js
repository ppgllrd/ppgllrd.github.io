(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const bst = (domains.bst = domains.bst || {});

  const T = core.VISUAL_STANDARD.tree;
  const vp = core.visualPrimitives;

  const BST_METRICS = Object.freeze({
    nodeRadius: T.nodeRadius,
    levelHeight: T.bstLevelHeight,
    topOffset: T.topOffset,
    structPtrW: T.structPtrW,
    structCellGap: T.structCellGap,
    structW: T.structPtrW * 3 + T.structCellGap * 2,
    structH: T.structH,
    structValGap: T.structValGap,
    structValMinW: T.structValMinW,
    structValH: T.structValH,
    structLevelHeight: T.structLevelHeight,
    structTopOffset: T.structTopOffset
  });

  function halfW(structView) {
    return structView ? BST_METRICS.structW / 2 : BST_METRICS.nodeRadius;
  }

  function halfH(structView) {
    return structView ? BST_METRICS.structH / 2 : BST_METRICS.nodeRadius;
  }

  function levelHeight(structView) {
    return structView ? BST_METRICS.structLevelHeight : BST_METRICS.levelHeight;
  }

  function topOffset(structView) {
    return structView ? BST_METRICS.structTopOffset : BST_METRICS.topOffset;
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
      y: targetPos.y - (structView ? hh + 46 : BST_METRICS.nodeRadius * 2.15),
      targetX: targetPos.x,
      targetY: targetPos.y
    };
  }

  function calculateTreeLayout(rootNode, structView) {
    const layout = new Map();
    if (!rootNode) return layout;

    let counter = 0;
    const spacingX = structView ? T.structSpacingX : BST_METRICS.nodeRadius * T.circleSpacingFactor;
    const lvlH = levelHeight(structView);
    const topOff = topOffset(structView);

    const traverse = (node, depth) => {
      if (!node) return;
      traverse(node.left, depth + 1);
      layout.set(node.id, {
        x: counter * spacingX,
        y: topOff + depth * lvlH,
        depth,
        height: node.height,
        value: node.value
      });
      counter++;
      traverse(node.right, depth + 1);
    };

    traverse(rootNode, 0);

    const rootPos = layout.get(rootNode.id);
    if (rootPos) {
      const offsetX = -rootPos.x;
      layout.forEach(pos => {
        pos.x += offsetX;
      });
    }

    return layout;
  }

  function getBoundsFromLayout(layout, structView) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let hasNodes = false;
    const hw = halfW(structView);
    const hh = halfH(structView);

    layout.forEach(pos => {
      hasNodes = true;
      if (structView) {
        const extLeft = BST_METRICS.structValGap + getValBoxWidth(pos.value) + 6;
        minX = Math.min(minX, pos.x - hw - extLeft);
        maxX = Math.max(maxX, pos.x + hw);
        minY = Math.min(minY, pos.y - hh);
        maxY = Math.max(maxY, pos.y + hh + 20);
      } else {
        minX = Math.min(minX, pos.x - 42);
        maxX = Math.max(maxX, pos.x + 42);
        minY = Math.min(minY, pos.y - 42);
        maxY = Math.max(maxY, pos.y + 42);
      }
    });

    if (hasNodes) {
      if (structView) {
        minY -= 80;
      } else {
        minY -= 20;
      }
    }

    return { minX, maxX, minY, maxY, hasNodes };
  }

const BSTLayout = {
    cameraPolicy: { profile: 'centered' },

    resolve(snapshot, viewOpts) {
      const structView = Boolean(viewOpts?.structView);
      const layout = calculateTreeLayout(snapshot.state, structView);
      const bounds = getBoundsFromLayout(layout, structView);
      return { layout, bounds, structView };
    },


    getBounds(resolved) {
        const b = resolved?.bounds;

        if (!b || !b.hasNodes) {
          return {
            minX: -200,
            maxX: 200,
            minY: 0,
            maxY: 300,
            hasNodes: false
          };
        }

        return b;
    }
  };

  bst.BST_METRICS = BST_METRICS;
  bst.halfW = halfW;
  bst.halfH = halfH;
  bst.levelHeight = levelHeight;
  bst.topOffset = topOffset;
  bst.getValBoxWidth = getValBoxWidth;
  bst.getFloatingPos = getFloatingPos;
  bst.BSTLayout = BSTLayout;
})(globalThis);

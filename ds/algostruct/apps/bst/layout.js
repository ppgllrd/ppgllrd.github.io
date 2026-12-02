(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const bst = (domains.bst = domains.bst || {});

  const BST_METRICS = Object.freeze({
    nodeRadius: 28,
    levelHeight: 82,
    topOffset: 65,
    structPtrW: 18,
    structCellGap: 1.5,
    structW: 18 * 3 + 1.5 * 2,
    structH: 40,
    structValGap: 22,
    structValMinW: 34,
    structValH: 40,
    structLevelHeight: 100,
    structTopOffset: 112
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
    return Math.max(BST_METRICS.structValMinW, String(val).length * 10 + 14);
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
    const spacingX = structView ? 155 : BST_METRICS.nodeRadius * 2.5;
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

    if (hasNodes && structView) {
      minY -= 80;
    }

    return { minX, maxX, minY, maxY, hasNodes };
  }

  const BSTLayout = {
    fitGlobalOnStart: true,

    resolve(snapshot, viewOpts) {
      const structView = Boolean(viewOpts?.structView);
      const layout = calculateTreeLayout(snapshot.state, structView);
      const bounds = getBoundsFromLayout(layout, structView);
      return { layout, bounds, structView };
    },

    defaultCamera(viewWidth) {
      return { scale: 1, x: viewWidth / 2, y: 65 };
    },

    getBounds(resolved, viewOpts, snapshot) {
      const b = resolved?.bounds;
      if (!b || !b.hasNodes) return { minX: -200, maxX: 200, minY: 0, maxY: 300, hasNodes: false };
      const floating = snapshot?.meta?.floating;
      if (!floating) return b;
      const structView = Boolean(viewOpts?.structView ?? resolved.structView);
      const fPos = getFloatingPos(resolved, floating, structView);
      if (!fPos) return b;
      const r = BST_METRICS.nodeRadius * 0.86;
      const extraRight = floating.targetVal !== undefined ? (floating.pillOnly ? 60 : 155) : r + 12;
      const extraLeft = floating.pillOnly ? 60 : r + 12;
      const extraTop = floating.pillOnly ? 16 : r + 8;
      const extraBot = floating.pillOnly ? 16 : r + 8;
      return {
        minX: Math.min(b.minX, fPos.x - extraLeft),
        maxX: Math.max(b.maxX, fPos.x + extraRight),
        minY: Math.min(b.minY, fPos.y - extraTop),
        maxY: Math.max(b.maxY, fPos.y + extraBot),
        hasNodes: true
      };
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

    getRelatedIds(domainState, entityId) {
      if (entityId === null || entityId === undefined || !domainState) return null;
      const findTarget = n => {
        if (!n) return null;
        if (n.id === entityId) return n;
        return findTarget(n.left) || findTarget(n.right);
      };
      const target = findTarget(domainState);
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

  bst.BST_METRICS = BST_METRICS;
  bst.halfW = halfW;
  bst.halfH = halfH;
  bst.levelHeight = levelHeight;
  bst.topOffset = topOffset;
  bst.getValBoxWidth = getValBoxWidth;
  bst.getFloatingPos = getFloatingPos;
  bst.BSTLayout = BSTLayout;
})(globalThis);

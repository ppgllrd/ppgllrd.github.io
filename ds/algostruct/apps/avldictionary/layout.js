(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const avldict = (domains.avldictionary = domains.avldictionary || {});

  const T = core.VISUAL_STANDARD.tree;

  const AVLDICT_METRICS = Object.freeze({
    nodeRadius: Math.max(T.nodeRadius, 30),
    levelHeight: Math.max(T.levelHeight, 82),
    topOffset: T.topOffset,
    structPtrW: T.structPtrW,
    structHeightW: T.structMetaW,
    structCellGap: T.structCellGap,
    structW: T.structPtrW * 3 + T.structMetaW + T.structCellGap * 3,
    structH: T.structH,
    structEntryGap: 20,
    structEntryW: 24,
    structEntryCellH: 23,
    structEntryH: 23 * 2 + T.structCellGap,
    structEntryTopOffset: -34,
    structBoxGap: 22,
    structBoxH: 23,
    structKeyMinW: 36,
    structValMinW: 40,
    structLevelHeight: Math.max(T.structLevelHeight, 136),
    structTopOffset: Math.max(T.structTopOffset, 108)
  });

  function truncateCircleValue(val) {
    const str = String(val ?? '');
    return str.length > 6 ? str.slice(0, 5) + '…' : str;
  }

  function truncateStructValue(val) {
    const str = String(val ?? '');
    return str.length > 8 ? str.slice(0, 7) + '…' : str;
  }

  function getKeyBoxWidth(key) {
    const str = String(key ?? '');
    return Math.max(AVLDICT_METRICS.structKeyMinW, str.length * 9.5 + 14);
  }

  function getValBoxWidth(val) {
    const shown = truncateStructValue(val);
    return Math.max(AVLDICT_METRICS.structValMinW, shown.length * 8.5 + 14);
  }

  function getNodeLeftExt(key, val) {
    const maxBoxW = Math.max(getKeyBoxWidth(key), getValBoxWidth(val));
    return (
      AVLDICT_METRICS.structEntryGap +
      AVLDICT_METRICS.structEntryW +
      AVLDICT_METRICS.structBoxGap +
      maxBoxW
    );
  }

  function halfW(structView) {
    return structView ? AVLDICT_METRICS.structW / 2 : AVLDICT_METRICS.nodeRadius;
  }

  function halfH(structView) {
    return structView ? AVLDICT_METRICS.structH / 2 : AVLDICT_METRICS.nodeRadius;
  }

  function levelHeight(structView) {
    return structView ? AVLDICT_METRICS.structLevelHeight : AVLDICT_METRICS.levelHeight;
  }

  function topOffset(structView) {
    return structView ? AVLDICT_METRICS.structTopOffset : AVLDICT_METRICS.topOffset;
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
        x: targetPos.x + dir * (structView ? 68 : 46),
        y: targetPos.y + (structView ? 92 : 88),
        targetX: targetPos.x,
        targetY: targetPos.y
      };
    }

    return {
      x: targetPos.x,
      y: targetPos.y - (structView ? hh + 48 : AVLDICT_METRICS.nodeRadius * 2.15),
      targetX: targetPos.x,
      targetY: targetPos.y
    };
  }

  function computeMaxLeftExt(rootNode) {
    let maxExt =
      AVLDICT_METRICS.structEntryGap +
      AVLDICT_METRICS.structEntryW +
      AVLDICT_METRICS.structBoxGap +
      Math.max(AVLDICT_METRICS.structKeyMinW, AVLDICT_METRICS.structValMinW);
    const walk = node => {
      if (!node) return;
      const ext = getNodeLeftExt(node.key, node.value);
      if (ext > maxExt) maxExt = ext;
      walk(node.left);
      walk(node.right);
    };
    walk(rootNode);
    return maxExt;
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
        const extLeft = structView ? getNodeLeftExt(node.key, node.value) + 8 : 0;
        const extRight = structView ? 18 : 0;
        const topExt = structView ? Math.max(hh, -AVLDICT_METRICS.structEntryTopOffset + 4) : hh;
        const botExt = structView
          ? Math.max(hh, AVLDICT_METRICS.structEntryTopOffset + AVLDICT_METRICS.structEntryH + 4)
          : hh;
        minX = Math.min(minX, pos.x - hw - extLeft);
        maxX = Math.max(maxX, pos.x + hw + extRight);
        minY = Math.min(minY, pos.y - topExt);
        maxY = Math.max(maxY, pos.y + botExt);

        if (isRoot) {
          minY = Math.min(minY, pos.y - hh - (structView ? 88 : 36));
        }
      }
      walk(node.left, false);
      walk(node.right, false);
    };

    walk(rootNode, true);
    return { minX, maxX, minY, maxY, hasNodes };
  }

  const AVLDictLayout = {
    resolve(snapshot, viewOpts) {
      const rootNode = snapshot.state;
      const structView = Boolean(viewOpts.structView);
      const layout = new Map();
      const metrics = new Map();

      if (!rootNode) {
        return {
          layout,
          metrics,
          bounds: { minX: -200, maxX: 200, minY: 0, maxY: 300, hasNodes: false }
        };
      }

      let order = 0;
      const spacingX = structView
        ? Math.max(T.structSpacingX, AVLDICT_METRICS.structW + computeMaxLeftExt(rootNode) + 24)
        : AVLDICT_METRICS.nodeRadius * Math.max(T.circleSpacingFactor, 1.85);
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

  avldict.AVLDICT_METRICS = AVLDICT_METRICS;
  avldict.truncateCircleValue = truncateCircleValue;
  avldict.truncateStructValue = truncateStructValue;
  avldict.getKeyBoxWidth = getKeyBoxWidth;
  avldict.getValBoxWidth = getValBoxWidth;
  avldict.getNodeLeftExt = getNodeLeftExt;
  avldict.halfW = halfW;
  avldict.halfH = halfH;
  avldict.levelHeight = levelHeight;
  avldict.topOffset = topOffset;
  avldict.getFloatingPos = getFloatingPos;
  avldict.AVLDictLayout = AVLDictLayout;
})(globalThis);

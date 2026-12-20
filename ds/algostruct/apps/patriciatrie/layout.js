(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const pt = (domains.patriciatrie = domains.patriciatrie || {});

  const T = core.VISUAL_STANDARD.tree;

  const METRICS = Object.freeze({
    nodeRadius: T.nodeRadius,
    nodeH: T.nodeRadius * 2,
    levelHeight: T.bstLevelHeight + 8,
    topOffset: T.topOffset,
    gapX: 26,
    structH: 42,
    structGapX: 30,
    structLevelHeight: 118,
    structTopOffset: 98,
    structSlotW: 24,
    structSlotH: 22
  });

  function nodeWidth(node, structView) {
    if (!node || node.id === 'root') {
      if (!structView) return METRICS.nodeRadius * 2;
      const keys = pt.sortedChildKeys(node);
      const mapSlotsW = Math.max(1, keys.length) * (METRICS.structSlotW + 4) + 8;
      return Math.max(92, 44 + mapSlotsW);
    }
    const label = node.label || '';
    if (structView) {
      const keys = pt.sortedChildKeys(node);
      const labelW = Math.max(38, label.length * 9 + 18);
      const mapSlotsW = Math.max(1, keys.length) * (METRICS.structSlotW + 4) + 8;
      return Math.max(108, 44 + labelW + mapSlotsW);
    }
    if (label.length <= 1) return METRICS.nodeRadius * 2;
    return Math.max(METRICS.nodeRadius * 2, Math.round(label.length * 10.6 + 24));
  }

  function halfH(structView) {
    return structView ? METRICS.structH / 2 : METRICS.nodeRadius;
  }

  function levelHeight(structView) {
    return structView ? METRICS.structLevelHeight : METRICS.levelHeight;
  }

  function topOffset(structView) {
    return structView ? METRICS.structTopOffset : METRICS.topOffset;
  }

  function getFloatingPos(resolved, floating, structView) {
    if (!floating) return null;
    const targetPos = resolved.layout.get(floating.targetId);
    if (!targetPos) return null;
    const hh = halfH(structView);
    if (floating.isCreating || floating.isMissing) {
      return {
        x: targetPos.x,
        y: targetPos.y + hh + 38,
        targetX: targetPos.x,
        targetY: targetPos.y
      };
    }
    return {
      x: targetPos.x,
      y: targetPos.y - (structView ? hh + 42 : METRICS.nodeRadius * 2.15),
      targetX: targetPos.x,
      targetY: targetPos.y
    };
  }

  function calculateLayout(rootNode, structView) {
    const layout = new Map();
    if (!rootNode) return layout;

    const lvlH = levelHeight(structView);
    const topOff = topOffset(structView);
    const baseGap = structView ? METRICS.structGapX : METRICS.gapX;
    const widths = new Map();

    const measure = n => {
      const keys = pt.sortedChildKeys(n);
      const selfW = nodeWidth(n, structView);
      if (keys.length === 0) {
        widths.set(n.id, selfW);
        return selfW;
      }
      let total = 0;
      keys.forEach((ch, idx) => {
        total += measure(n.children[ch]);
        if (idx < keys.length - 1) total += baseGap;
      });
      const subW = Math.max(selfW, total);
      widths.set(n.id, subW);
      return subW;
    };

    const assign = (n, centerX, depth) => {
      const selfW = nodeWidth(n, structView);
      layout.set(n.id, {
        x: centerX,
        y: topOff + depth * lvlH,
        depth,
        w: selfW,
        h: structView ? METRICS.structH : METRICS.nodeH,
        label: n.label,
        prefix: n.prefix,
        isEnd: Boolean(n.isEnd)
      });

      const keys = pt.sortedChildKeys(n);
      if (keys.length === 0) return;

      let totalChildrenW = 0;
      keys.forEach((ch, idx) => {
        totalChildrenW += widths.get(n.children[ch].id);
        if (idx < keys.length - 1) totalChildrenW += baseGap;
      });

      let cursorX = centerX - totalChildrenW / 2;
      keys.forEach((ch, idx) => {
        const child = n.children[ch];
        const cw = widths.get(child.id);
        assign(child, cursorX + cw / 2, depth + 1);
        cursorX += cw + (idx < keys.length - 1 ? baseGap : 0);
      });
    };

    measure(rootNode);
    assign(rootNode, 0, 0);
    return layout;
  }

  function getBoundsFromLayout(layout, structView) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let hasNodes = false;
    const hh = halfH(structView);

    layout.forEach(pos => {
      hasNodes = true;
      const hw = pos.w / 2 + 24;
      minX = Math.min(minX, pos.x - hw);
      maxX = Math.max(maxX, pos.x + hw);
      minY = Math.min(minY, pos.y - hh - 40);
      maxY = Math.max(maxY, pos.y + hh + 38);
    });

    if (hasNodes) {
      minY -= structView ? 48 : 20;
      maxY += 24;
    }

    return { minX, maxX, minY, maxY, hasNodes };
  }

  const PatriciaLayout = {
    cameraPolicy: { profile: 'centered', padX: 28, padY: 22 },

    resolve(snapshot, viewOpts) {
      const structView = Boolean(viewOpts?.structView);
      const layout = calculateLayout(snapshot?.state, structView);
      const bounds = getBoundsFromLayout(layout, structView);
      return { layout, bounds, structView };
    },

    getBounds(resolved) {
      const b = resolved?.bounds;
      if (!b || !b.hasNodes) {
        return { minX: -200, maxX: 200, minY: 0, maxY: 280, hasNodes: false };
      }
      return b;
    }
  };

  pt.METRICS = METRICS;
  pt.nodeWidth = nodeWidth;
  pt.halfH = halfH;
  pt.levelHeight = levelHeight;
  pt.topOffset = topOffset;
  pt.getFloatingPos = getFloatingPos;
  pt.PatriciaLayout = PatriciaLayout;
})(globalThis);

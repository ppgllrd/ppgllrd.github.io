(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const pairingheap = (domains.pairingheap = domains.pairingheap || {});

  const T = core.VISUAL_STANDARD.tree;
  const vp = core.visualPrimitives;

  const PAIRING_METRICS = Object.freeze({
    nodeRadius: T.nodeRadius,
    levelHeight: T.levelHeight,
    topOffset: T.topOffset,
    circleGapX: 18,
    structPtrW: T.structPtrW,
    structCellGap: T.structCellGap,
    // Authentic LCRS node record: [elem | child | sibling]
    structW: T.structPtrW * 3 + T.structCellGap * 2,
    structH: T.structH,
    structValGap: T.structValGap,
    structValMinW: T.structValMinW,
    structValH: T.structValH,
    structLevelHeight: T.structLevelHeight + 24,
    structTopOffset: T.structTopOffset,
    structSiblingGap: 36,
    structForestGap: 56
  });

  function halfW(structView) {
    return structView ? PAIRING_METRICS.structW / 2 : PAIRING_METRICS.nodeRadius;
  }

  function halfH(structView) {
    return structView ? PAIRING_METRICS.structH / 2 : PAIRING_METRICS.nodeRadius;
  }

  function levelHeight(structView) {
    return structView ? PAIRING_METRICS.structLevelHeight : PAIRING_METRICS.levelHeight;
  }

  function topOffset(structView) {
    return structView ? PAIRING_METRICS.structTopOffset : PAIRING_METRICS.topOffset;
  }

  function getValBoxWidth(val) {
    return vp.treeStructValWidth(val);
  }

  function getEmptySlotPointerY(nodeY, scale = 1) {
    return nodeY - (PAIRING_METRICS.structH / 2) * scale - T.rootOffsetY;
  }

  // Circle view: balanced multi-way tidy layout grouping siblings neatly centered under parent
  function calculateCircleForestLayout(roots, rootDepths) {
    const layout = new Map();
    if (!roots || roots.length === 0) return layout;

    const r = PAIRING_METRICS.nodeRadius;
    const nodeSpan = r * 2 + 10;
    const gap = PAIRING_METRICS.circleGapX;
    const forestGap = 46;
    const lvlH = levelHeight(false);
    const topOff = topOffset(false);
    const widths = new Map();

    const measure = node => {
      if (!node) return 0;
      if (node.isEmptySlot || !node.children || node.children.length === 0) {
        widths.set(node.id, nodeSpan);
        return nodeSpan;
      }
      let sum = 0;
      node.children.forEach((ch, idx) => {
        sum += measure(ch);
        if (idx < node.children.length - 1) sum += gap;
      });
      const w = Math.max(nodeSpan, sum);
      widths.set(node.id, w);
      return w;
    };

    const assign = (node, centerX, depth, rootIndex, parentId, childIdx, siblingCount, prevSiblingId, nextSiblingId) => {
      if (!node) return;
      layout.set(node.id, {
        x: centerX,
        y: topOff + depth * lvlH,
        depth,
        rootIndex,
        parentId,
        childIdx,
        siblingCount,
        prevSiblingId,
        nextSiblingId,
        val: node.val,
        isEmptySlot: Boolean(node.isEmptySlot)
      });

      const kids = node.children || [];
      if (kids.length === 0) return;

      let totalW = 0;
      kids.forEach((ch, idx) => {
        totalW += widths.get(ch.id);
        if (idx < kids.length - 1) totalW += gap;
      });

      let cursor = centerX - totalW / 2;
      kids.forEach((ch, idx) => {
        const cw = widths.get(ch.id);
        assign(
          ch,
          cursor + cw / 2,
          depth + 1,
          rootIndex,
          node.id,
          idx,
          kids.length,
          idx > 0 ? kids[idx - 1].id : null,
          idx < kids.length - 1 ? kids[idx + 1].id : null
        );
        cursor += cw + (idx < kids.length - 1 ? gap : 0);
      });
    };

    let forestCursor = 0;
    roots.forEach((rn, idx) => {
      if (!rn) return;
      const w = measure(rn);
      const baseDepth = rootDepths[idx] !== undefined ? rootDepths[idx] : 0;
      assign(rn, forestCursor + w / 2, baseDepth, idx, null, 0, 1, null, null);
      forestCursor += w + forestGap;
    });

    return layout;
  }

  // Struct view: authentic LCRS layout where children[0] drops vertically below parent
  // and siblings sit strictly left-to-right at the exact same depth without colliding with Val boxes
  function calculateStructForestLayout(roots, rootDepths) {
    const layout = new Map();
    if (!roots || roots.length === 0) return layout;

    const hw = PAIRING_METRICS.structW / 2;
    const lvlH = levelHeight(true);
    const topOff = topOffset(true);
    const sibGap = PAIRING_METRICS.structSiblingGap;
    const forestGap = PAIRING_METRICS.structForestGap;

    const nodeLeftExtent = node =>
      node.isEmptySlot ? PAIRING_METRICS.structPtrW / 2 + 10 : hw + PAIRING_METRICS.structValGap + getValBoxWidth(node.val) + 6;
    const nodeRightExtent = node => (node.isEmptySlot ? PAIRING_METRICS.structPtrW / 2 + 10 : hw + 8);

    // Returns { width, rootOffsetX } for a subtree so leftExtent >= 0 relative to x=0
    const metrics = new Map();
    const measure = node => {
      if (!node) return { left: 0, right: 0 };
      const selfL = nodeLeftExtent(node);
      const selfR = nodeRightExtent(node);
      const kids = node.children || [];
      if (kids.length === 0) {
        const m = { left: selfL, right: selfR, childOffsets: [] };
        metrics.set(node.id, m);
        return m;
      }

      let cursor = 0;
      const childOffsets = [];
      let minChildX = Infinity;
      let maxChildX = -Infinity;

      kids.forEach((ch, idx) => {
        const cm = measure(ch);
        // Align first child directly under parent (x = 0) when possible
        const cx = idx === 0 ? 0 : cursor + cm.left;
        childOffsets.push(cx);
        minChildX = Math.min(minChildX, cx - cm.left);
        maxChildX = Math.max(maxChildX, cx + cm.right);
        cursor = cx + cm.right + sibGap;
      });

      const m = {
        left: Math.max(selfL, -minChildX),
        right: Math.max(selfR, maxChildX),
        childOffsets
      };
      metrics.set(node.id, m);
      return m;
    };

    const assign = (node, x, depth, rootIndex, parentId, childIdx, siblingCount, prevSiblingId, nextSiblingId) => {
      if (!node) return;
      layout.set(node.id, {
        x,
        y: topOff + depth * lvlH,
        depth,
        rootIndex,
        parentId,
        childIdx,
        siblingCount,
        prevSiblingId,
        nextSiblingId,
        val: node.val,
        isEmptySlot: Boolean(node.isEmptySlot)
      });

      const kids = node.children || [];
      const m = metrics.get(node.id);
      kids.forEach((ch, idx) => {
        assign(
          ch,
          x + m.childOffsets[idx],
          depth + 1,
          rootIndex,
          node.id,
          idx,
          kids.length,
          idx > 0 ? kids[idx - 1].id : null,
          idx < kids.length - 1 ? kids[idx + 1].id : null
        );
      });
    };

    let forestCursor = 0;
    roots.forEach((rn, idx) => {
      if (!rn) return;
      const m = measure(rn);
      const baseDepth = rootDepths[idx] !== undefined ? rootDepths[idx] : 0;
      const rootX = forestCursor + m.left;
      assign(rn, rootX, baseDepth, idx, null, 0, 1, null, null);
      forestCursor = rootX + m.right + forestGap;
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
          maxX = Math.max(maxX, pos.x + PAIRING_METRICS.structPtrW / 2 + 12);
          minY = Math.min(minY, pos.y - hh - 88);
          maxY = Math.max(maxY, pos.y - hh - 16);
        } else {
          const extLeft = PAIRING_METRICS.structValGap + getValBoxWidth(pos.val) + 8;
          minX = Math.min(minX, pos.x - hw - extLeft);
          maxX = Math.max(maxX, pos.x + hw + 12);
          minY = Math.min(minY, pos.y - hh - 46);
          maxY = Math.max(maxY, pos.y + hh + 38);
          if (pos.parentId === null) {
            minY = Math.min(minY, pos.y - hh - 88);
          }
        }
      } else {
        minX = Math.min(minX, pos.x - 52);
        maxX = Math.max(maxX, pos.x + 52);
        minY = Math.min(minY, pos.y - 56);
        maxY = Math.max(maxY, pos.y + 52);
      }
    });

    return { minX, maxX, minY, maxY, hasNodes };
  }

  const PairingLayout = {
    resolve(snapshot, viewOpts) {
      const structView = Boolean(viewOpts?.structView);
      const roots = snapshot.state?.roots || [];
      const rootDepths = snapshot.state?.rootDepths || [];

      const layout = structView
        ? calculateStructForestLayout(roots, rootDepths)
        : calculateCircleForestLayout(roots, rootDepths);
      const bounds = getBoundsFromLayout(layout, structView, null);
      const focusIndices = snapshot.meta?.focusIndices || null;
      const focusBounds = focusIndices
        ? getBoundsFromLayout(layout, structView, focusIndices)
        : bounds;

      return { layout, bounds, focusBounds, structView };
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
      if (!b || !b.hasNodes) return b || { minX: -200, maxX: 200, minY: 0, maxY: 300, hasNodes: false };
      const shouldFit = Boolean(snap?.shouldFit ?? snap?.meta?.shouldFit);
      return { ...b, centerVertically: shouldFit };
    },

    getFocusBounds(resolved, _viewOpts, snap) {
      const b = resolved.focusBounds || resolved.bounds;
      if (!b || !b.hasNodes) return b || { minX: -200, maxX: 200, minY: 0, maxY: 300, hasNodes: false };
      const shouldFit = Boolean(snap?.shouldFit ?? snap?.meta?.shouldFit);
      const hasFocus = Boolean(snap?.meta?.focusIndices);
      return { ...b, centerVertically: shouldFit || hasFocus };
    }
  };

  pairingheap.PAIRING_METRICS = PAIRING_METRICS;
  pairingheap.halfW = halfW;
  pairingheap.halfH = halfH;
  pairingheap.levelHeight = levelHeight;
  pairingheap.topOffset = topOffset;
  pairingheap.getValBoxWidth = getValBoxWidth;
  pairingheap.getEmptySlotPointerY = getEmptySlotPointerY;
  pairingheap.PairingLayout = PairingLayout;
})(globalThis);

(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const qt = (domains.quadtree = domains.quadtree || {});

  const QT_METRICS = Object.freeze({
    // Default dual view (2D spatial plane on left + 4-way quadtree diagram on right)
    planeSize: 380,
    planeGap: 72,
    nodeW: 62,
    nodeH: 30,
    ptRowH: 14,
    nodeGapX: 10,
    levelGapY: 56,
    topY: 42,
    // Implementation (structView) metrics
    structCellW: 40,
    structCellH: 34,
    structGap: 3,
    structBandGap: 42,
    structLevelH: 138,
    structTopY: 64,
    ptBoxW: 66,
    ptBoxH: 26,
    ptBoxGap: 6
  });

  function getDualNodeHeight(node) {
    const M = QT_METRICS;
    if (!node || node.divided) return M.nodeH;
    const count = node.points ? node.points.length : 0;
    if (count <= 1) return M.nodeH;
    return Math.max(M.nodeH, count * M.ptRowH + 10);
  }

  function computeStructWidth(node) {
    const M = QT_METRICS;
    // 5 cells across: [pts* | nw | ne | sw | se]
    const selfW = 5 * M.structCellW + 4 * M.structGap;
    const ptsCount = node.points ? node.points.length : 0;
    const ptsRowW = ptsCount > 0 ? ptsCount * M.ptBoxW + (ptsCount - 1) * M.ptBoxGap : 0;
    return Math.max(selfW, ptsRowW);
  }

  function layoutTreeCompact(rootNode) {
    const M = QT_METRICS;
    const pos = new Map();
    const widthCache = new Map();
    const depthMaxH = new Map();

    const measure = node => {
      if (!node) return 0;
      const nh = getDualNodeHeight(node);
      const prevMax = depthMaxH.get(node.depth) || 0;
      if (nh > prevMax) depthMaxH.set(node.depth, nh);

      if (!node.divided || !node.children) {
        widthCache.set(node.id, M.nodeW);
        return M.nodeW;
      }
      let sum = 0;
      qt.QUAD_KEYS.forEach((qk, idx) => {
        if (idx > 0) sum += M.nodeGapX;
        sum += measure(node.children[qk]);
      });
      const w = Math.max(M.nodeW, sum);
      widthCache.set(node.id, w);
      return w;
    };

    const totalW = measure(rootNode);

    const depthCenterY = new Map();
    let curTop = M.topY;
    const maxDepth = Math.max(0, ...depthMaxH.keys());
    for (let d = 0; d <= maxDepth; d++) {
      const dh = depthMaxH.get(d) || M.nodeH;
      depthCenterY.set(d, curTop + dh / 2);
      curTop += dh + M.levelGapY;
    }

    const place = (node, centerX) => {
      if (!node) return;
      const nh = getDualNodeHeight(node);
      pos.set(node.id, { node, x: centerX, y: depthCenterY.get(node.depth), h: nh });
      if (!node.divided || !node.children) return;
      const totalChildW =
        qt.QUAD_KEYS.reduce((acc, qk, i) => acc + widthCache.get(node.children[qk].id) + (i > 0 ? M.nodeGapX : 0), 0);
      let cursorX = centerX - totalChildW / 2;
      for (const qk of qt.QUAD_KEYS) {
        const ch = node.children[qk];
        const cw = widthCache.get(ch.id);
        place(ch, cursorX + cw / 2);
        cursorX += cw + M.nodeGapX;
      }
    };

    place(rootNode, 0);
    return { pos, totalW };
  }

  function layoutStructView(rootNode) {
    const M = QT_METRICS;
    const pos = new Map();
    const widthCache = new Map();

    const measure = node => {
      if (!node) return 0;
      const selfW = computeStructWidth(node);
      if (!node.divided || !node.children) {
        widthCache.set(node.id, selfW);
        return selfW;
      }
      let childrenW = 0;
      qt.QUAD_KEYS.forEach((qk, i) => {
        if (i > 0) childrenW += M.structBandGap;
        childrenW += measure(node.children[qk]);
      });
      const w = Math.max(selfW, childrenW);
      widthCache.set(node.id, w);
      return w;
    };

    const place = (node, centerX, y) => {
      if (!node) return;
      const selfW = 5 * M.structCellW + 4 * M.structGap;
      pos.set(node.id, { node, x: centerX, y, selfW });
      if (!node.divided || !node.children) return;
      const totalChildW =
        qt.QUAD_KEYS.reduce((acc, qk, i) => acc + widthCache.get(node.children[qk].id) + (i > 0 ? M.structBandGap : 0), 0);
      let cursorX = centerX - totalChildW / 2;
      for (const qk of qt.QUAD_KEYS) {
        const ch = node.children[qk];
        const cw = widthCache.get(ch.id);
        place(ch, cursorX + cw / 2, y + M.structLevelH);
        cursorX += cw + M.structBandGap;
      }
    };

    measure(rootNode);
    place(rootNode, 0, M.structTopY);

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = -56;
    let maxY = M.structTopY + M.structCellH + 96;
    for (const entry of pos.values()) {
      const half = Math.max(entry.selfW, computeStructWidth(entry.node)) / 2;
      minX = Math.min(minX, entry.x - half - 36);
      maxX = Math.max(maxX, entry.x + half + 36);
      maxY = Math.max(maxY, entry.y + M.structCellH + 90);
    }
    return {
      structView: true,
      structPos: pos,
      bounds: { minX, maxX, minY, maxY, hasNodes: true }
    };
  }

  function resolveLayout(snapshot, viewOpts = {}) {
    const rootNode = snapshot?.state?.root;
    const structView = Boolean(viewOpts?.structView);
    if (!rootNode) {
      return {
        structView,
        bounds: { minX: -240, maxX: 240, minY: 0, maxY: 320, hasNodes: false }
      };
    }

    if (structView) {
      return layoutStructView(rootNode);
    }

    const M = QT_METRICS;
    const { pos: rawTreePos, totalW } = layoutTreeCompact(rootNode);
    const treeW = Math.max(240, totalW);
    const totalWAll = M.planeSize + M.planeGap + treeW;
    const planeX = -totalWAll / 2;
    const planeY = 24;
    const treeOriginX = planeX + M.planeSize + M.planeGap + treeW / 2;

    const treePos = new Map();
    let maxTreeY = planeY + M.planeSize;
    for (const [id, entry] of rawTreePos.entries()) {
      const wx = treeOriginX + entry.x;
      const wy = entry.y + 32;
      const nh = entry.h || M.nodeH;
      treePos.set(id, { node: entry.node, x: wx, y: wy, h: nh });
      if (wy + nh / 2 + 24 > maxTreeY) maxTreeY = wy + nh / 2 + 24;
    }

    return {
      structView: false,
      planeX,
      planeY,
      planeSize: M.planeSize,
      treeOriginX,
      treePos,
      bounds: {
        minX: planeX - 42,
        maxX: planeX + totalWAll + 42,
        minY: -22,
        maxY: Math.max(planeY + M.planeSize + 62, maxTreeY + 32),
        hasNodes: true
      }
    };
  }

  const QuadtreeLayout = {
    cameraPolicy: {
      profile: 'centered',
      emptyAnchorY: 100,
      padY: 76,
      padX: 68,
      rightSafePad: 32,
      bottomSafePad: 32
    },

    resolve(snapshot, viewOpts) {
      return resolveLayout(snapshot, viewOpts);
    },

    getBounds(resolved) {
      return resolved?.bounds || { minX: -240, maxX: 240, minY: 0, maxY: 320, hasNodes: false };
    }
  };

  qt.QT_METRICS = QT_METRICS;
  qt.QuadtreeLayout = QuadtreeLayout;
})(globalThis);

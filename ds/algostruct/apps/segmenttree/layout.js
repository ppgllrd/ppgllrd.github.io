(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const st = (domains.segmenttree = domains.segmenttree || {});

  const S = core.VISUAL_STANDARD;

  const ST_METRICS = Object.freeze({
    nodeW: 66,
    nodeH: 42,
    nodeRadius: 9,
    leafStepX: 82,
    levelH: 104,
    topY: 48,
    cellSize: 54,
    cellGap: 6,
    cellPitch: 60,
    treeCellSize: 42,
    treeCellGap: 4,
    treeCellPitch: 46,
    arrayGapFromTree: 112,
    treeArrayGapFromArr: 78
  });

  function resolveLayout(snapshot, viewOpts = {}) {
    const state = snapshot?.state;
    const arr = state?.arr || [];
    const nodes = state?.nodes || [];
    const showTreeArray = Boolean(viewOpts?.showTreeArray);

    if (!arr.length || !nodes.length) {
      return {
        nodePos: new Map(),
        maxDepth: 0,
        arrayY: 220,
        treeArrayY: 298,
        bounds: { minX: -240, maxX: 240, minY: 0, maxY: 280, hasNodes: false }
      };
    }

    const n = arr.length;
    const totalLeafW = (n - 1) * ST_METRICS.leafStepX;
    const leafX = i => -totalLeafW / 2 + i * ST_METRICS.leafStepX;

    // Position leaves evenly at their actual depths, and center each internal node above its children.
    const byIdx = new Map(nodes.map(nd => [nd.idx, nd]));
    const nodePos = new Map();
    let maxDepth = 0;

    const place = idx => {
      const nd = byIdx.get(idx);
      if (!nd) return 0;
      if (nd.depth > maxDepth) maxDepth = nd.depth;
      const y = ST_METRICS.topY + nd.depth * ST_METRICS.levelH;
      let x;
      if (nd.isLeaf) {
        x = leafX(nd.l);
      } else {
        const lx = place(idx * 2);
        const rx = place(idx * 2 + 1);
        x = (lx + rx) / 2;
      }
      nodePos.set(idx, { ...nd, x, y });
      return x;
    };
    place(1);

    const arrayY = ST_METRICS.topY + maxDepth * ST_METRICS.levelH + ST_METRICS.arrayGapFromTree;
    const treeArrayY = arrayY + ST_METRICS.cellSize + ST_METRICS.treeArrayGapFromArr;

    let minX = -totalLeafW / 2 - ST_METRICS.nodeW / 2 - 40;
    let maxX = totalLeafW / 2 + ST_METRICS.nodeW / 2 + 40;

    const arrW = n * ST_METRICS.cellPitch - ST_METRICS.cellGap;
    minX = Math.min(minX, -arrW / 2 - 64);
    maxX = Math.max(maxX, arrW / 2 + 48);

    let maxY = arrayY + ST_METRICS.cellSize + 68;
    if (showTreeArray && state.tree && state.tree.length > 1) {
      const tLen = state.tree.length - 1;
      const tW = tLen * ST_METRICS.treeCellPitch - ST_METRICS.treeCellGap;
      minX = Math.min(minX, -tW / 2 - 74);
      maxX = Math.max(maxX, tW / 2 + 36);
      maxY = treeArrayY + ST_METRICS.treeCellSize + 44;
    }

    return {
      nodePos,
      maxDepth,
      arrayY,
      treeArrayY,
      bounds: {
        minX,
        maxX,
        minY: -12,
        maxY,
        hasNodes: true
      }
    };
  }

  const SegmentTreeLayout = {
    cameraPolicy: {
      profile: 'centered',
      emptyAnchorY: ST_METRICS.topY,
      padY: 96,
      padX: 72,
      rightSafePad: 36,
      bottomSafePad: 36
    },

    resolve(snapshot, viewOpts) {
      return resolveLayout(snapshot, viewOpts);
    },

    getBounds(resolved) {
      return resolved?.bounds || { minX: -240, maxX: 240, minY: 0, maxY: 280, hasNodes: false };
    }
  };

  st.ST_METRICS = ST_METRICS;
  st.SegmentTreeLayout = SegmentTreeLayout;
})(globalThis);

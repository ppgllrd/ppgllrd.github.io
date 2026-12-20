(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const sl = (domains.skiplist = domains.skiplist || {});

  const METRICS = Object.freeze({
    // Logical view
    colGap: 108,
    headColW: 62,
    nodeW: 54,
    cellH: 40,
    levelGap: 20,      // Vertical gap between stacked level cells (levelStep = cellH + levelGap)
    baseTopPad: 62,
    bottomPad: 68,
    nullStub: 28,
    // Struct / Implementation view (Java Node<T> { T elem; Node<T>[] next; })
    structColGap: 124,
    structHeadW: 48,
    structNodeW: 48,
    structCellH: 38,
    structLevelGap: 16,
    structValW: 46,
    structValH: 34,
    structValGap: 22
  });

  function levelStep(structView) {
    return structView ? METRICS.structCellH + METRICS.structLevelGap : METRICS.cellH + METRICS.levelGap;
  }

  function cellH(structView) {
    return structView ? METRICS.structCellH : METRICS.cellH;
  }

  function getValueBoxWidth(val) {
    const s = String(val ?? '');
    return Math.max(METRICS.structValW, s.length * 10 + 14);
  }

  const SkipListLayout = {
    baseMorphSpeed: 1.5,
    cameraPolicy: { profile: 'centered', padX: 30, padY: 24 },

    resolve(snapshot, viewOpts) {
      const state = snapshot?.state;
      const structView = Boolean(viewOpts?.structView);
      const layout = new Map();
      if (!state) {
        return {
          layout,
          activeLevels: 1,
          baseY: 200,
          stepY: levelStep(structView),
          bounds: { minX: -200, maxX: 200, minY: 0, maxY: 280, hasNodes: false }
        };
      }

      const ordered = sl.getOrderedNodes(state);
      const activeLevels = Math.max(1, state.level + 1);
      const stepY = levelStep(structView);
      const cH = cellH(structView);
      const baseY = METRICS.baseTopPad + (activeLevels - 1) * stepY + cH / 2 + (structView ? 48 : 16);
      const gap = structView ? METRICS.structColGap : METRICS.colGap;
      const headW = structView ? METRICS.structHeadW : METRICS.headColW;
      const nodeW = structView ? METRICS.structNodeW : METRICS.nodeW;

      const columns = [
        { id: 'head', node: state.head, w: headW, colIdx: 0 },
        ...ordered.map((n, i) => ({ id: n.id, node: n, w: nodeW, colIdx: i + 1 }))
      ];

      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;

      columns.forEach(c => {
        const x = c.colIdx * gap;
        const height = c.id === 'head' ? activeLevels : c.node.height;
        const topY = baseY - (height - 1) * stepY - cH / 2;
        const botY = baseY + cH / 2;
        layout.set(c.id, {
          id: c.id,
          node: c.node,
          x,
          w: c.w,
          height,
          baseY,
          stepY,
          cellH: cH,
          topY,
          botY,
          colIdx: c.colIdx
        });
        minX = Math.min(minX, x - c.w / 2 - (structView ? 38 : 28));
        maxX = Math.max(maxX, x + c.w / 2 + METRICS.nullStub + 46);
        minY = Math.min(minY, topY - (structView ? 78 : 54));
        maxY = Math.max(maxY, botY + (structView ? METRICS.structValGap + METRICS.structValH + 26 : 38));
      });

      const shiftX = (minX + maxX) / 2;
      layout.forEach(p => {
        p.x -= shiftX;
      });
      minX -= shiftX;
      maxX -= shiftX;

      return {
        layout,
        activeLevels,
        baseY,
        stepY,
        cellH: cH,
        bounds: { minX, maxX, minY, maxY, hasNodes: ordered.length > 0 }
      };
    },

    getBounds(resolved) {
      return resolved?.bounds || { minX: -200, maxX: 200, minY: 0, maxY: 280, hasNodes: false };
    }
  };

  sl.METRICS = METRICS;
  sl.levelStep = levelStep;
  sl.cellH = cellH;
  sl.getValueBoxWidth = getValueBoxWidth;
  sl.SkipListLayout = SkipListLayout;
})(globalThis);

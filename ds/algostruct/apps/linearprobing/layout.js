(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const linearprobing = (domains.linearprobing = domains.linearprobing || {});

  const LP_METRICS = Object.freeze({
    boxSize: 46,
    cellGap: 3,
    leftPanelW: 105,
    structW: 72,
    structH: 36,
    dataBoxW: 36,
    dataBoxH: 32,
    dataOffsetY: 56
  });

  function computeBounds(snap) {
    const cap = snap?.state?.capacity || 11;
    const meta = snap?.meta || {};
    const cellSize = LP_METRICS.boxSize;

    if (meta.rehashMode) {
      const maxCap = Math.max(meta.oldCapacity || cap, cap);
      const halfW = (maxCap * cellSize) / 2;
      return {
        minX: -halfW - 150,
        maxX: halfW + 70,
        minY: -265,
        maxY: 225,
        hasNodes: true,
        centerVertically: false
      };
    }

    const halfW = (cap * cellSize) / 2;
    return {
      minX: -halfW - LP_METRICS.leftPanelW - 115,
      maxX: halfW + 65,
      minY: -165,
      maxY: 225,
      hasNodes: true,
      centerVertically: false
    };
  }

  const LinearProbingLayout = {
    fitGlobalOnStart: false,

    resolve(snapshot) {
      return {
        bounds: computeBounds(snapshot)
      };
    },

    defaultCamera(viewWidth, viewHeight) {
      const b = computeBounds(null);
      const w = b.maxX - b.minX + 80;
      const h = b.maxY - b.minY + 80;
      const scale = Math.min(1.15, Math.max(0.25, Math.min(viewWidth / w, viewHeight / h)));
      return {
        scale,
        x: viewWidth / 2 - ((b.minX + b.maxX) / 2) * scale,
        y: viewHeight / 2 - ((b.minY + b.maxY) / 2) * scale
      };
    },

    getBounds(resolved) {
      return resolved?.bounds || computeBounds(null);
    },

    mergeBounds(b1, b2) {
      if (!b1 || !b1.hasNodes) return b2 || computeBounds(null);
      if (!b2 || !b2.hasNodes) return b1;
      return {
        minX: Math.min(b1.minX, b2.minX),
        maxX: Math.max(b1.maxX, b2.maxX),
        minY: Math.min(b1.minY, b2.minY),
        maxY: Math.max(b1.maxY, b2.maxY),
        hasNodes: true,
        centerVertically: false
      };
    }
  };

  linearprobing.LP_METRICS = LP_METRICS;
  linearprobing.LinearProbingLayout = LinearProbingLayout;
})(globalThis);

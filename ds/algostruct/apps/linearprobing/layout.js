(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const linearprobing = (domains.linearprobing = domains.linearprobing || {});
  const S = core.VISUAL_STANDARD;

  const LP_METRICS = Object.freeze({
    boxSize: S.cell,
    cellGap: S.arrayGap,
    cellPitch: S.arrayPitch,
    leftPanelW: 135,
    structW: S.struct.cellW,
    structH: S.struct.cellH,
    structRowGap: S.struct.rowGap,
    structRowStep: S.struct.rowStep,
    dataBoxW: S.cell,
    dataBoxH: S.cell,
    objGap: S.objectGap,
    dataOffsetY: S.cellCenter + S.objectGap
  });

  function arrayWidth(capacity) {
    return capacity > 0 ? capacity * LP_METRICS.cellPitch - LP_METRICS.cellGap : 0;
  }

  function computeBounds(snap) {
    const cap = snap?.state?.capacity || 11;
    const meta = snap?.meta || {};

    if (meta.rehashMode) {
      const maxCap = Math.max(meta.oldCapacity || cap, cap);
      const halfW = arrayWidth(maxCap) / 2;
      return {
        minX: -halfW - 180,
        maxX: halfW + 60,
        minY: -285,
        maxY: 245,
        hasNodes: true,
        centerVertically: false
      };
    }

    const halfW = arrayWidth(cap) / 2;
    return {
      minX: -halfW - LP_METRICS.leftPanelW - 275,
      maxX: halfW + 50,
      minY: -175,
      maxY: 255,
      hasNodes: true,
      centerVertically: false
    };
  }

  const LinearProbingLayout = {
    fitGlobalOnStart: false,
    arrayWidth,

    resolve(snapshot) {
      return {
        bounds: computeBounds(snapshot)
      };
    },

    defaultCamera(viewWidth, viewHeight) {
      const b = computeBounds(null);
      const rawW = Math.max(1, b.maxX - b.minX);
      const rawH = Math.max(1, b.maxY - b.minY);
      const padX = Math.min(96, viewWidth * 0.1);
      const padY = 84;
      let scale = Math.min(1.15, Math.max(0.12, Math.min(viewWidth / (rawW + padX), viewHeight / (rawH + padY))));
      const sceneCX = (b.minX + b.maxX) / 2;
      const sceneCY = (b.minY + b.maxY) / 2;
      let x = viewWidth / 2 - sceneCX * scale;

      const legendSafeLeft = 248;
      const rightSafePad = 28;
      if (viewWidth >= 880 && b.minX * scale + x < legendSafeLeft) {
        const availW = Math.max(200, viewWidth - legendSafeLeft - rightSafePad);
        scale = Math.min(1.15, Math.max(0.12, Math.min(availW / rawW, viewHeight / (rawH + padY))));
        x = legendSafeLeft + availW / 2 - sceneCX * scale;
      }

      return {
        scale,
        x,
        y: viewHeight / 2 - sceneCY * scale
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

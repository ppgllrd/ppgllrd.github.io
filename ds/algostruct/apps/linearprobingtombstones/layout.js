(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const lpt = (domains.linearprobingtombstones = domains.linearprobingtombstones || {});
  const S = core.VISUAL_STANDARD;

  const LPT_METRICS = Object.freeze({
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
    return capacity > 0 ? capacity * LPT_METRICS.cellPitch - LPT_METRICS.cellGap : 0;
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
        maxY: 255,
        hasNodes: true,
        centerVertically: false
      };
    }

    const halfW = arrayWidth(cap) / 2;
    const minY = meta.iterator ? -365 : -175;
    const maxX = meta.iterator ? halfW + LPT_METRICS.cellPitch + 50 : halfW + 50;
    return {
      minX: -halfW - LPT_METRICS.leftPanelW - 275,
      maxX,
      minY,
      maxY: 305,
      hasNodes: true,
      centerVertically: false
    };
  }

  const LinearProbingTombstonesLayout = {
    cameraPolicy: {
      profile: 'horizontalFlow',
      fitGlobalOnStart: false,
      verticalAlign: 'auto',
      padX: null,
      padXRatio: 0.1,
      maxPadX: 96,
      padY: 84,
      safePadX: 0,
      minScale: 0.12,
      maxScale: 1.15,
      defaultBounds: () => computeBounds(null)
    },
    arrayWidth,

    resolve(snapshot) {
      return {
        bounds: computeBounds(snapshot)
      };
    },

    getBounds(resolved) {
      return resolved?.bounds || computeBounds(null);
    }
  };

  lpt.LPT_METRICS = LPT_METRICS;
  lpt.LinearProbingTombstonesLayout = LinearProbingTombstonesLayout;
})(globalThis);

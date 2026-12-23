(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const lpb = (domains.linearprobingbag = domains.linearprobingbag || {});
  const S = core.VISUAL_STANDARD;

  // Slot (58x58) -> Entry<T> [elem* | count] (24 + 4 + 26 = 54 x 26)
  //   -> Element (38x28) below elem* at entryTop + 40
  //   -> h:idx +dist badge (48x16) below Element at entryTop + 74
  const LPB_METRICS = Object.freeze({
    boxSize: S.cell,
    cellGap: 10,
    cellPitch: S.cell + 10,
    leftPanelW: 135,
    structW: S.struct.cellW,
    structH: S.struct.cellH,
    structRowGap: S.struct.rowGap,
    structRowStep: S.struct.rowStep,
    objGap: 24,
    entryPtrW: 24,
    entryCountW: 26,
    entryCellGap: 4,
    entryW: 54,
    entryH: 26,
    elemBoxW: 38,
    elemBoxH: 28,
    elemGapY: 14,
    badgeW: 48,
    badgeH: 16,
    badgeGapY: 6,
    dotR: 4.5,
    entryArrowHead: 8,
    get elemOffsetY() {
      return this.entryH + this.elemGapY;
    },
    get badgeOffsetY() {
      return this.elemOffsetY + this.elemBoxH + this.badgeGapY;
    },
    get slotStackHeight() {
      return this.boxSize + this.objGap + this.badgeOffsetY + this.badgeH;
    }
  });

  function arrayWidth(capacity) {
    return capacity > 0 ? capacity * LPB_METRICS.cellPitch - LPB_METRICS.cellGap : 0;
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
        minY: -335,
        maxY: 295,
        hasNodes: true,
        centerVertically: false
      };
    }

    const halfW = arrayWidth(cap) / 2;
    const minY = meta.iterator ? -395 : -175;
    const maxX = meta.iterator ? halfW + LPB_METRICS.cellPitch + 50 : halfW + 50;
    const maxY = meta.shiftArrow ? 285 : 265;
    return {
      minX: -halfW - LPB_METRICS.leftPanelW - 275,
      maxX,
      minY,
      maxY,
      hasNodes: true,
      centerVertically: false
    };
  }

  const LinearProbingBagLayout = {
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

  lpb.LPB_METRICS = LPB_METRICS;
  lpb.LinearProbingBagLayout = LinearProbingBagLayout;
})(globalThis);

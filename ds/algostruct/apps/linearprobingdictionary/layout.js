(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const lpd = (domains.linearprobingdictionary = domains.linearprobingdictionary || {});
  const S = core.VISUAL_STANDARD;

  // Variant 2 (Staggered):
  //   table[i] (58x58) -> Entry<K,V> [key* | val*] (25+2+25 = 52 x 25)
  //   -> Key (34x26) under key* at entryTop + 39
  //   -> Value (34x26) staggered under val* at entryTop + 77
  //   -> h:idx +dist badge (48x16) below Value at entryTop + 109
  const LPD_METRICS = Object.freeze({
    boxSize: S.cell,
    cellGap: 10,
    cellPitch: S.cell + 10,
    leftPanelW: 135,
    structW: S.struct.cellW,
    structH: S.struct.cellH,
    structRowGap: S.struct.rowGap,
    structRowStep: S.struct.rowStep,
    objGap: 24,
    entryPtrW: 25,
    entryCellGap: 4,
    entryW: 52,
    entryH: 25,
    keyBoxW: 34,
    keyBoxH: 26,
    valBoxW: 34,
    valBoxH: 26,
    keyGapY: 14,
    valGapY: 12,
    badgeW: 48,
    badgeH: 16,
    badgeGapY: 6,
    dotR: 4.5,
    entryArrowHead: 8,
    get keyOffsetY() {
      return this.entryH + this.keyGapY;
    },
    get valOffsetY() {
      return this.keyOffsetY + this.keyBoxH + this.valGapY;
    },
    get badgeOffsetY() {
      return this.valOffsetY + this.valBoxH + this.badgeGapY;
    },
    get slotStackHeight() {
      return this.boxSize + this.objGap + this.badgeOffsetY + this.badgeH;
    }
  });

  function arrayWidth(capacity) {
    return capacity > 0 ? capacity * LPD_METRICS.cellPitch - LPD_METRICS.cellGap : 0;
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
        minY: -365,
        maxY: 325,
        hasNodes: true,
        centerVertically: false
      };
    }

    const halfW = arrayWidth(cap) / 2;
    const minY = meta.iterator ? -365 : -175;
    const maxX = meta.iterator ? halfW + LPD_METRICS.cellPitch + 50 : halfW + 50;
    const maxY = meta.shiftArrow ? 320 : 295;
    return {
      minX: -halfW - LPD_METRICS.leftPanelW - 275,
      maxX,
      minY,
      maxY,
      hasNodes: true,
      centerVertically: false
    };
  }

  const LinearProbingDictLayout = {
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

  lpd.LPD_METRICS = LPD_METRICS;
  lpd.LinearProbingDictLayout = LinearProbingDictLayout;
})(globalThis);

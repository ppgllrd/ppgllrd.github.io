(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.weighteddigraph = domains.weighteddigraph || {});

  const CANVAS_W = 1360;
  const MIN_CANVAS_H = 684;

  const GEOM = Object.freeze({
    graphBox: { x: 24, y: 42, w: 492, minH: 500 },
    graphPad: 54,
    nodeRadius: 24,
    keysTitleX: 652,
    keysOvalX: 576,
    keysOvalW: 152,
    keyBubbleW: 54,
    keyBubbleH: 38,
    dictsTitleX: 1096,
    dictsOvalX: 856,
    dictsOvalW: 480,
    dictCapsuleMaxW: 432,
    dictCapsuleMinW: 78,
    dictCapsuleH: 38,
    ovalHeaderH: 38,
    ovalTopPad: 22,
    ovalBottomPad: 24,
    rowPitch: 56,
    mappingTopY: 90,
    resultH: 64,
    resultBottomMargin: 24
  });

  function formatEntryToken(entry) {
    return `${entry.v} → ${entry.w}`;
  }

  function computeDictCapsuleGeometry(entries) {
    const items = entries || [];
    if (items.length === 0) {
      return {
        isEmpty: true,
        w: GEOM.dictCapsuleMinW,
        fontSize: 16,
        padX: 14,
        braceW: 10,
        sepW: 12,
        tokenWidths: []
      };
    }

    let fontSize = items.length > 5 ? 12.5 : items.length > 3 ? 14 : 15;
    const measureFor = fs => {
      const charW = fs * 0.62;
      const braceW = Math.round(charW + 3);
      const sepW = Math.round(charW * 1.55);
      const padX = 14;
      const tokenWidths = items.map(e => Math.max(46, Math.round(formatEntryToken(e).length * charW + 14)));
      const innerW =
        braceW * 2 +
        tokenWidths.reduce((s, tw) => s + tw, 0) +
        Math.max(0, items.length - 1) * sepW;
      return { fontSize: fs, braceW, sepW, padX, tokenWidths, totalW: padX * 2 + innerW };
    };

    let m = measureFor(fontSize);
    if (m.totalW > GEOM.dictCapsuleMaxW) {
      fontSize = Math.max(10.0, fontSize * (GEOM.dictCapsuleMaxW / m.totalW));
      m = measureFor(fontSize);
    }

    return {
      isEmpty: false,
      w: Math.max(GEOM.dictCapsuleMinW, Math.min(GEOM.dictCapsuleMaxW, Math.round(m.totalW))),
      ...m
    };
  }

  const WeightedDiGraphLayout = {
    cameraPolicy: {
      profile: 'centered',
      padX: 18,
      padY: 18
    },

    getCacheKey(snapshot) {
      const st = snapshot?.state;
      if (!st) return 'empty';
      return (st.vertices || [])
        .map(v => {
          const p = st.positions?.[v];
          const posKey = p ? `${p.x.toFixed(3)},${p.y.toFixed(3)}` : '0,0';
          const entries = (st.adj?.[v] || []).map(e => `${e.v}:${e.w}`).join(',');
          return `${v}@${posKey}:${entries}`;
        })
        .join('|');
    },

    resolve(snapshot) {
      const st = snapshot?.state || domain.createEmptyState('sample');
      const vertices = st.vertices || [];
      const n = vertices.length;

      const listH =
        n > 0
          ? GEOM.ovalHeaderH + GEOM.ovalTopPad + (n - 1) * GEOM.rowPitch + GEOM.dictCapsuleH + GEOM.ovalBottomPad
          : 280;
      const mappingBottomY = GEOM.mappingTopY + listH;
      const canvasH = Math.max(MIN_CANVAS_H, mappingBottomY + GEOM.resultH + GEOM.resultBottomMargin + 26);
      const resultY = canvasH - GEOM.resultH - GEOM.resultBottomMargin;

      const graphBox = {
        x: GEOM.graphBox.x,
        y: GEOM.graphBox.y,
        w: GEOM.graphBox.w,
        h: resultY - 22 - GEOM.graphBox.y
      };

      const innerW = Math.max(120, graphBox.w - GEOM.graphPad * 2);
      const innerH = Math.max(120, graphBox.h - 46 - GEOM.graphPad * 2);
      const innerX = graphBox.x + GEOM.graphPad;
      const innerY = graphBox.y + 42 + GEOM.graphPad;

      const graphNodes = {};
      for (const v of vertices) {
        const norm = st.positions?.[v] || { x: 0.5, y: 0.5 };
        graphNodes[v] = {
          id: v,
          x: innerX + norm.x * innerW,
          y: innerY + norm.y * innerH
        };
      }

      const firstRowCenterY =
        n > 0
          ? GEOM.mappingTopY + GEOM.ovalHeaderH + GEOM.ovalTopPad + GEOM.keyBubbleH / 2
          : GEOM.mappingTopY + listH / 2;

      const keyCenterX = GEOM.keysOvalX + GEOM.keysOvalW / 2;
      const dictCenterX = GEOM.dictsOvalX + GEOM.dictsOvalW / 2;

      const mappingRows = {};
      vertices.forEach((v, idx) => {
        const cy = firstRowCenterY + idx * GEOM.rowPitch;
        const entries = st.adj?.[v] || [];
        const cap = computeDictCapsuleGeometry(entries);
        const dictX = dictCenterX - cap.w / 2;
        const dictY = cy - GEOM.dictCapsuleH / 2;

        const tokens = [];
        const commas = [];
        let openBraceX = dictX + cap.padX;
        let closeBraceX = dictX + cap.w - cap.padX;

        if (!cap.isEmpty) {
          const totalInner =
            cap.braceW * 2 +
            cap.tokenWidths.reduce((s, tw) => s + tw, 0) +
            Math.max(0, entries.length - 1) * cap.sepW;
          let curX = dictX + (cap.w - totalInner) / 2;
          openBraceX = curX + cap.braceW / 2;
          curX += cap.braceW;

          entries.forEach((entry, ti) => {
            const tw = cap.tokenWidths[ti];
            tokens.push({
              id: entry.v,
              v: entry.v,
              wVal: entry.w,
              label: formatEntryToken(entry),
              x: curX,
              y: dictY + 5,
              w: tw,
              h: GEOM.dictCapsuleH - 10,
              cx: curX + tw / 2,
              cy
            });
            curX += tw;
            if (ti < entries.length - 1) {
              commas.push({ x: curX + cap.sepW * 0.42, cy });
              curX += cap.sepW;
            }
          });
          closeBraceX = curX + cap.braceW / 2;
        }

        mappingRows[v] = {
          id: v,
          index: idx,
          cy,
          keyX: keyCenterX - GEOM.keyBubbleW / 2,
          keyY: cy - GEOM.keyBubbleH / 2,
          keyW: GEOM.keyBubbleW,
          keyH: GEOM.keyBubbleH,
          keyCenterX,
          dictX,
          dictY,
          dictW: cap.w,
          dictH: GEOM.dictCapsuleH,
          dictFontSize: cap.fontSize,
          openBraceX,
          closeBraceX,
          tokens,
          commas,
          entries,
          arrowX1: keyCenterX + 26,
          arrowX2: dictX - 6
        };
      });

      const keysOval = {
        x: GEOM.keysOvalX,
        y: GEOM.mappingTopY,
        w: GEOM.keysOvalW,
        h: listH
      };

      const dictsOval = {
        x: GEOM.dictsOvalX,
        y: GEOM.mappingTopY,
        w: GEOM.dictsOvalW,
        h: listH
      };

      const resultBox = {
        x: GEOM.graphBox.x,
        y: resultY,
        w: CANVAS_W - GEOM.graphBox.x * 2,
        h: GEOM.resultH
      };

      return {
        CANVAS_W,
        canvasH,
        graphBox,
        graphNodes,
        keysOval,
        dictsOval,
        mappingRows,
        resultBox,
        bounds: { minX: 0, minY: 0, maxX: CANVAS_W, maxY: canvasH, hasNodes: true }
      };
    },

    getBounds(resolved) {
      return resolved?.bounds || { minX: 0, minY: 0, maxX: CANVAS_W, maxY: MIN_CANVAS_H, hasNodes: true };
    }
  };

  domain.GEOM = GEOM;
  domain.formatEntryToken = formatEntryToken;
  domain.WeightedDiGraphLayout = WeightedDiGraphLayout;
})(globalThis);

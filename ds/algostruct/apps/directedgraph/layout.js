(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.directedgraph = domains.directedgraph || {});

  const CANVAS_W = 1360;
  const MIN_CANVAS_H = 684;

  const GEOM = Object.freeze({
    graphBox: { x: 24, y: 42, w: 492, minH: 500 },
    graphPad: 54,
    nodeRadius: 24,
    keysTitleX: 668,
    keysOvalX: 584,
    keysOvalW: 168,
    keyBubbleW: 54,
    keyBubbleH: 38,
    setsTitleX: 1126,
    setsOvalX: 904,
    setsOvalW: 432,
    setCapsuleMaxW: 376,
    setCapsuleMinW: 78,
    setCapsuleH: 38,
    ovalHeaderH: 38,
    ovalTopPad: 22,
    ovalBottomPad: 24,
    rowPitch: 56,
    mappingTopY: 90,
    resultH: 64,
    resultBottomMargin: 24
  });

  function computeSetCapsuleGeometry(adjList) {
    const items = adjList || [];
    if (items.length === 0) {
      return {
        isEmpty: true,
        w: GEOM.setCapsuleMinW,
        fontSize: 16,
        padX: 14,
        braceW: 10,
        sepW: 12,
        tokenWidths: []
      };
    }

    let fontSize = 1.2 * (items.length > 7 ? 12.5 : items.length > 5 ? 14 : 15.5);
    const measureFor = fs => {
      const charW = fs * 0.62;
      const braceW = Math.round(charW + 2);
      const sepW = Math.round(charW * 1.45);
      const padX = 14;
      const tokenWidths = items.map(tok => Math.max(20, Math.round(tok.length * charW + 8)));
      const innerW =
        braceW * 2 +
        tokenWidths.reduce((s, tw) => s + tw, 0) +
        Math.max(0, items.length - 1) * sepW;
      return { fontSize: fs, braceW, sepW, padX, tokenWidths, totalW: padX * 2 + innerW };
    };

    let m = measureFor(fontSize);
    if (m.totalW > GEOM.setCapsuleMaxW) {
      fontSize = Math.max(10.5, fontSize * (GEOM.setCapsuleMaxW / m.totalW));
      m = measureFor(fontSize);
    }

    return {
      isEmpty: false,
      w: Math.max(GEOM.setCapsuleMinW, Math.min(GEOM.setCapsuleMaxW, Math.round(m.totalW))),
      ...m
    };
  }

  const DirectedGraphLayout = {
    cameraPolicy: {
      profile: 'centered',
      padX: 18,
      padY: 18
    },

    getCacheKey(snapshot) {
      const st = snapshot?.state;
      if (!st) return 'empty';
      const dictRemoved = (snapshot?.meta?.dictRemoved || []).join(',');
      const rows = (st.vertices || [])
        .map(v => {
          const p = st.positions?.[v];
          const posKey = p ? `${p.x.toFixed(3)},${p.y.toFixed(3)}` : '0,0';
          return `${v}@${posKey}:${(st.adj?.[v] || []).join(',')}`;
        })
        .join('|');
      return `${rows}#removed=${dictRemoved}`;
    },

    resolve(snapshot) {
      const st = snapshot?.state || domain.createEmptyState('sample');
      const vertices = st.vertices || [];
      const dictRemovedSet = new Set(snapshot?.meta?.dictRemoved || []);
      const dictVertices = vertices.filter(v => !dictRemovedSet.has(v));
      const n = dictVertices.length;

      const listH =
        n > 0
          ? GEOM.ovalHeaderH + GEOM.ovalTopPad + (n - 1) * GEOM.rowPitch + GEOM.setCapsuleH + GEOM.ovalBottomPad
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
      const setCenterX = GEOM.setsOvalX + GEOM.setsOvalW / 2;

      const mappingRows = {};
      dictVertices.forEach((v, idx) => {
        const cy = firstRowCenterY + idx * GEOM.rowPitch;
        const adj = st.adj?.[v] || [];
        const cap = computeSetCapsuleGeometry(adj);
        const setX = setCenterX - cap.w / 2;
        const setY = cy - GEOM.setCapsuleH / 2;

        const tokens = [];
        const commas = [];
        let openBraceX = setX + cap.padX;
        let closeBraceX = setX + cap.w - cap.padX;

        if (!cap.isEmpty) {
          const totalInner =
            cap.braceW * 2 +
            cap.tokenWidths.reduce((s, tw) => s + tw, 0) +
            Math.max(0, adj.length - 1) * cap.sepW;
          let curX = setX + (cap.w - totalInner) / 2;
          openBraceX = curX + cap.braceW / 2;
          curX += cap.braceW;

          adj.forEach((tok, ti) => {
            const tw = cap.tokenWidths[ti];
            tokens.push({
              id: tok,
              x: curX,
              y: setY + 5,
              w: tw,
              h: GEOM.setCapsuleH - 10,
              cx: curX + tw / 2,
              cy
            });
            curX += tw;
            if (ti < adj.length - 1) {
              commas.push({ x: curX + cap.sepW * 0.36, cy });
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
          setX,
          setY,
          setW: cap.w,
          setH: GEOM.setCapsuleH,
          setFontSize: cap.fontSize,
          openBraceX,
          closeBraceX,
          tokens,
          commas,
          adj,
          arrowX1: keyCenterX + 26,
          arrowX2: setX - 6
        };
      });

      const keysOval = {
        x: GEOM.keysOvalX,
        y: GEOM.mappingTopY,
        w: GEOM.keysOvalW,
        h: listH
      };

      const setsOval = {
        x: GEOM.setsOvalX,
        y: GEOM.mappingTopY,
        w: GEOM.setsOvalW,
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
        setsOval,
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
  domain.DirectedGraphLayout = DirectedGraphLayout;
})(globalThis);

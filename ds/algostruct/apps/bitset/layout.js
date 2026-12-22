(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.bitset = domains.bitset || {});

  const GEOM = Object.freeze({
    canvasW: 1120,
    leftPad: 52,
    rowLabelW: 170,
    cellW: 66,
    cellH: 46,
    cellGap: 8,
    summaryW: 172,
    headerY: 88,
    firstRowY: 122,
    rowPitch: 74,
    bCellH: 30,
    bRowPitch: 48,
    maskRowH: 30,
    maskRowPitch: 38,
    calcLineH: 22,
    ribbonH: 58,
    bottomPad: 26
  });

  const BitSetLayout = {
    cameraPolicy: {
      profile: 'centered',
      padX: 20,
      padY: 18
    },

    getCacheKey(snapshot, viewOpts = {}) {
      const st = snapshot?.state;
      const meta = snapshot?.meta || {};
      const wordsLen = st?.words?.length || 0;
      const showB = Boolean(meta.setOpView || viewOpts?.showSetB);
      const bLen = meta.setOpView?.bWords?.length || (showB ? (st?.bElements?.length || 0) : 0);
      const maskRows = meta.maskRow ? (meta.maskRow.invert ? 4 : 3) : 0;
      const opRows = meta.setOpView && meta.setOpView.phase === 'word' ? (meta.setOpView.invertB ? 4 : 3) : 0;
      const calcCount = (meta.calcLines || []).length;
      return `${wordsLen}:${showB ? 1 : 0}:${bLen}:${maskRows}:${opRows}:${calcCount}`;
    },

    resolve(snapshot, viewOpts = {}) {
      const st = snapshot?.state || domain.createEmptyState('sample');
      const meta = snapshot?.meta || {};
      const wordCount = Math.max(1, (st.words || []).length);
      const bitCols = domain.WORD_BITS;

      const gridW = bitCols * GEOM.cellW + (bitCols - 1) * GEOM.cellGap;
      const totalContentW = GEOM.rowLabelW + 20 + gridW + 24 + GEOM.summaryW;
      const canvasW = Math.max(GEOM.canvasW, totalContentW + GEOM.leftPad * 2);
      const contentX = Math.round((canvasW - totalContentW) / 2);
      const gridX = contentX + GEOM.rowLabelW + 20;
      const summaryX = gridX + gridW + 24;

      const rows = [];
      for (let wi = 0; wi < wordCount; wi++) {
        const y = GEOM.firstRowY + wi * GEOM.rowPitch;
        const cells = [];
        for (let col = 0; col < bitCols; col++) {
          const bi = bitCols - 1 - col;
          const x = gridX + col * (GEOM.cellW + GEOM.cellGap);
          cells.push({
            wi,
            bi,
            col,
            globalVal: wi * bitCols + bi,
            x,
            y,
            w: GEOM.cellW,
            h: GEOM.cellH,
            cx: x + GEOM.cellW / 2,
            cy: y + GEOM.cellH / 2
          });
        }
        rows.push({
          wi,
          y,
          cy: y + GEOM.cellH / 2,
          rangeLabel: `[${wi * bitCols}..${wi * bitCols + bitCols - 1}]`,
          labelX: contentX,
          summaryX,
          summaryW: GEOM.summaryW,
          cells
        });
      }

      let curY = GEOM.firstRowY + (wordCount - 1) * GEOM.rowPitch + GEOM.cellH + 34;

      // Optional full Set B word grid (shown during set operations OR when user toggles showSetB)
      const showSetBGrid = Boolean(meta.setOpView || viewOpts?.showSetB);
      let bWords = [];
      if (meta.setOpView?.bWords) {
        bWords = meta.setOpView.bWords;
      } else if (showSetBGrid) {
        const bElems = st.bElements || [];
        const bMax = bElems.length > 0 ? bElems[bElems.length - 1] : 0;
        const bLen = Math.max(wordCount, bElems.length > 0 ? domain.wordIndexOf(bMax) + 1 : 1);
        bWords = domain.wordsFromElements(bElems, bLen).slice(0, domain.MAX_WORDS);
      }

      const bSectionBox = showSetBGrid
        ? {
            x: contentX,
            y: curY,
            w: totalContentW,
            h: 34 + bWords.length * GEOM.bRowPitch + 8,
            headerY: curY + 18,
            firstRowY: curY + 34,
            wordCount: bWords.length
          }
        : null;
      if (bSectionBox) curY += bSectionBox.h + 14;

      // Optional aligned bitwise mask band (3 rows for |,&,^ or 4 rows for clear's & ~) OR active set-op word comparison band
      const hasMask = Boolean(meta.maskRow);
      const maskRowCount = hasMask ? (meta.maskRow.invert ? 4 : 3) : 0;
      const hasWordOp = Boolean(meta.setOpView && meta.setOpView.phase === 'word');
      const wordOpRowCount = hasWordOp ? (meta.setOpView.invertB ? 4 : 3) : 0;
      const auxRows = Math.max(maskRowCount, wordOpRowCount);
      const auxH = auxRows > 0 ? 18 + (auxRows - 1) * GEOM.maskRowPitch + GEOM.maskRowH + 14 : 0;
      const auxBox = { x: contentX, y: curY, w: totalContentW, h: auxH, rowCount: auxRows };
      if (auxH > 0) curY += auxH + 12;

      // Optional structured calculation breakdown card
      const calcLines = Array.isArray(meta.calcLines) ? meta.calcLines : [];
      const calcH = calcLines.length > 0 ? 16 + calcLines.length * GEOM.calcLineH + 10 : 0;
      const calcBox = { x: contentX, y: curY, w: totalContentW, h: calcH };
      if (calcH > 0) curY += calcH + 12;

      const ribbonBox = { x: contentX, y: curY, w: totalContentW, h: GEOM.ribbonH };
      const canvasH = curY + GEOM.ribbonH + GEOM.bottomPad;

      return {
        canvasW,
        canvasH,
        contentX,
        gridX,
        gridW,
        summaryX,
        bitCols,
        rows,
        showSetBGrid,
        bWords,
        bSectionBox,
        auxBox,
        calcBox,
        ribbonBox,
        bounds: { minX: 0, minY: 0, maxX: canvasW, maxY: canvasH, hasNodes: true }
      };
    },

    getBounds(resolved) {
      return resolved?.bounds || { minX: 0, minY: 0, maxX: GEOM.canvasW, maxY: 620, hasNodes: true };
    }
  };

  domain.GEOM = GEOM;
  domain.BitSetLayout = BitSetLayout;
})(globalThis);

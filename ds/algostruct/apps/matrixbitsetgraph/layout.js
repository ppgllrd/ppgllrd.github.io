(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.matrixbitsetgraph = domains.matrixbitsetgraph || {});

  const CANVAS_W = 1360;
  const MIN_CANVAS_H = 744;

  const GEOM = Object.freeze({
    graphBox: { x: 24, y: 38, w: 486, h: 618 },
    graphPad: 52,
    nodeRadius: 24,

    // Top-right strip: indexToVertex[] array
    arrZone: { x: 528, y: 38, w: 808, h: 98 },
    // Aligned directly below indexToVertex[]: occupiedIndices (BitSet as boolean[])
    bitZone: { x: 528, y: 148, w: 808, h: 108 },
    // Bottom-middle: vertexToIndex dictionary
    mapZone: { x: 528, y: 268, w: 264, minH: 388 },
    // Bottom-right: boolean[][] adjacency matrix
    matrixZone: { x: 808, y: 268, w: 528, h: 388 },

    resultH: 64,
    resultBottomMargin: 22
  });

  const MatrixBitSetGraphLayout = {
    cameraPolicy: {
      profile: 'centered',
      padX: 18,
      padY: 18
    },

    getCacheKey(snapshot) {
      const st = snapshot?.state;
      if (!st) return 'empty';
      const verts = Object.keys(st.vertexToIndex || {});
      const posSig = verts
        .map(v => {
          const p = st.positions?.[v];
          return `${v}:${st.vertexToIndex[v]}@${p ? `${p.x.toFixed(3)},${p.y.toFixed(3)}` : '0,0'}`;
        })
        .join('|');
      return `${st.capacity}:${posSig}`;
    },

    resolve(snapshot) {
      const st = snapshot?.state || domain.createEmptyState('sample');
      const cap = st.capacity || domain.INITIAL_CAPACITY;
      const vertices = domain.getActiveVertices(st);

      // Dynamically grow map zone if > 9 entries so rows never overflow
      const mapRowPitch = vertices.length > 9 ? 28 : 34;
      const neededMapH = Math.max(GEOM.mapZone.minH, 52 + Math.max(1, vertices.length) * mapRowPitch + 14);
      const rightBottom = Math.max(GEOM.matrixZone.y + GEOM.matrixZone.h, GEOM.mapZone.y + neededMapH);

      const canvasH = Math.max(MIN_CANVAS_H, rightBottom + GEOM.resultH + GEOM.resultBottomMargin + 18);
      const resultY = canvasH - GEOM.resultH - GEOM.resultBottomMargin;

      const graphBox = {
        x: GEOM.graphBox.x,
        y: GEOM.graphBox.y,
        w: GEOM.graphBox.w,
        h: resultY - 18 - GEOM.graphBox.y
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

      // Shared horizontal slot metrics so occupiedIndices[i] aligns 1:1 under indexToVertex[i]
      const arrBox = { ...GEOM.arrZone };
      const bitBox = { ...GEOM.bitZone };
      const arrPadX = 16;
      const arrGap = cap > 10 ? 3 : 5;
      const arrInnerW = arrBox.w - arrPadX * 2;
      const arrCellW = Math.min(54, Math.floor((arrInnerW - arrGap * (cap - 1)) / cap));
      const arrCellH = cap > 10 ? 34 : 40;
      const arrTotalW = cap * arrCellW + (cap - 1) * arrGap;
      const arrStartX = arrBox.x + (arrBox.w - arrTotalW) / 2;
      const arrCellY = arrBox.y + 46;

      const arraySlots = [];
      for (let i = 0; i < cap; i++) {
        arraySlots.push({
          index: i,
          x: arrStartX + i * (arrCellW + arrGap),
          y: arrCellY,
          w: arrCellW,
          h: arrCellH
        });
      }

      const bitCellH = cap > 10 ? 30 : 34;
      const bitCellY = bitBox.y + 46;
      const bitSlots = [];
      for (let i = 0; i < cap; i++) {
        bitSlots.push({
          index: i,
          x: arrStartX + i * (arrCellW + arrGap),
          y: bitCellY,
          w: arrCellW,
          h: bitCellH
        });
      }

      // vertexToIndex map rows
      const mapBox = {
        x: GEOM.mapZone.x,
        y: GEOM.mapZone.y,
        w: GEOM.mapZone.w,
        h: rightBottom - GEOM.mapZone.y
      };
      const mapRows = [];
      const rowStartY = mapBox.y + 52;
      const keyBubbleW = 46;
      const idxBubbleW = 44;
      const rowH = Math.min(30, mapRowPitch - 4);
      const keyX = mapBox.x + 28;
      const idxX = mapBox.x + mapBox.w - 28 - idxBubbleW;
      vertices.forEach((v, rIdx) => {
        const cy = rowStartY + rIdx * mapRowPitch + rowH / 2;
        mapRows.push({
          vertex: v,
          index: st.vertexToIndex[v],
          cy,
          keyX,
          keyY: cy - rowH / 2,
          keyW: keyBubbleW,
          keyH: rowH,
          idxX,
          idxY: cy - rowH / 2,
          idxW: idxBubbleW,
          idxH: rowH,
          arrowX1: keyX + keyBubbleW + 8,
          arrowX2: idxX - 8
        });
      });

      // boolean[][] matrix grid
      const matrixBox = {
        x: GEOM.matrixZone.x,
        y: GEOM.matrixZone.y,
        w: GEOM.matrixZone.w,
        h: rightBottom - GEOM.matrixZone.y
      };
      const hdrPadLeft = cap > 10 ? 52 : 60;
      const hdrPadTop = cap > 10 ? 64 : 74;
      const availMatW = matrixBox.w - hdrPadLeft - 18;
      const availMatH = matrixBox.h - hdrPadTop - 16;
      const cellGap = cap > 10 ? 2 : 3;
      const cellSize = Math.max(
        17,
        Math.min(38, Math.floor((Math.min(availMatW, availMatH) - cellGap * (cap - 1)) / cap))
      );
      const gridSide = cap * cellSize + (cap - 1) * cellGap;
      const gridX = matrixBox.x + hdrPadLeft + Math.max(0, (availMatW - gridSide) / 2);
      const gridY = matrixBox.y + hdrPadTop + Math.max(0, (availMatH - gridSide) / 2);

      const matrixGrid = {
        cap,
        x: gridX,
        y: gridY,
        cellSize,
        cellGap,
        side: gridSide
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
        arrBox,
        arraySlots,
        bitBox,
        bitSlots,
        mapBox,
        mapRows,
        matrixBox,
        matrixGrid,
        resultBox,
        bounds: { minX: 0, minY: 0, maxX: CANVAS_W, maxY: canvasH, hasNodes: true }
      };
    },

    getBounds(resolved) {
      return resolved?.bounds || { minX: 0, minY: 0, maxX: CANVAS_W, maxY: MIN_CANVAS_H, hasNodes: true };
    }
  };

  domain.GEOM = GEOM;
  domain.MatrixBitSetGraphLayout = MatrixBitSetGraphLayout;
})(globalThis);

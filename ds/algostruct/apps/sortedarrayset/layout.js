(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const sortedarrayset = (domains.sortedarrayset = domains.sortedarrayset || {});

  const SORTEDARRAYSET_VISUAL = {
    cell: 58,
    cellCenter: 29,
    cellPitch: 62,
    objGap: 30,
    rowHeight: 58,
    rowStrokeCompensation: 58 * 0.04,
    structLeftX: 210,
    structTopY: 160,
    arrayLeftX: 325,
    arrayTopY: 160,
    reallocOldArrayY: 125,
    reallocNewArrayY: 405,
    transientValueY: 20,
    structLabelGap: 16,
    listPointerBoxOffsetX: 90,
    listPointerBoxOffsetY: 90,
    listPointerLabelGap: 15,
    listPointerLabelBaselineFromBoxTop: 58 * 0.71,
    dotRadius: 8,
    structFlashRadius: 58 * 0.48,
    indexLabelGap: 11,
    cellCornerRadius: 8,
    pointerLabelGap: 10,
    stroke: {
      normalWidth: 3,
      highlightWidth: 4,
      arrowHeadLength: 17
    },
    fonts: {
      structLabel: '25px "IBM Plex Mono", monospace',
      ptrLabel: '26px "IBM Plex Mono", monospace',
      indexLabel: '22px "IBM Plex Mono", monospace',
      auxLabel: '22px "IBM Plex Mono", monospace',
      iteratorLabel: '18px "IBM Plex Mono", monospace',
      sceneLabel: 'bold 24px "Plus Jakarta Sans", Arial, sans-serif'
    }
  };

  function cloneItemsWithCoords(items, fn) {
    return (items || []).map((item, idx) => {
      const next = { ...item };
      fn(next, idx);
      return next;
    });
  }

  const SortedArraySetLayout = {
    fitGlobalOnStart: false,

    resolve(snap) {
      const m = snap?.meta || {};
      return {
        ...m,
        cells: cloneItemsWithCoords(m.cells, (c, i) => {
          if (c.x === undefined) c.x = SORTEDARRAYSET_VISUAL.arrayLeftX + i * SORTEDARRAYSET_VISUAL.cellPitch;
          if (c.y === undefined) c.y = SORTEDARRAYSET_VISUAL.arrayTopY;
        }),
        ghosts: cloneItemsWithCoords(m.ghosts, g => {
          if (g.x === undefined) g.x = SORTEDARRAYSET_VISUAL.arrayLeftX + (g.i ?? 0) * SORTEDARRAYSET_VISUAL.cellPitch;
          if (g.y === undefined) g.y = SORTEDARRAYSET_VISUAL.transientValueY;
        }),
        ptrs: cloneItemsWithCoords(m.ptrs, (p, i) => {
          if (p.x === undefined) p.x = SORTEDARRAYSET_VISUAL.arrayLeftX + (p.i ?? 0) * SORTEDARRAYSET_VISUAL.cellPitch;
          if (p.y === undefined) p.y = SORTEDARRAYSET_VISUAL.arrayTopY - 95 - i * (SORTEDARRAYSET_VISUAL.cell + 6);
        }),
        objBoxes: cloneItemsWithCoords(m.objBoxes, o => {
          if (o.x === undefined) o.x = SORTEDARRAYSET_VISUAL.arrayLeftX + (o.i ?? 0) * SORTEDARRAYSET_VISUAL.cellPitch;
          if (o.y === undefined) o.y = SORTEDARRAYSET_VISUAL.arrayTopY;
        }),
        iterators: (m.iterators || []).map(it => ({ ...it })),
        searchBoxes: (m.searchBoxes || []).map(sb => ({ ...sb })),
        customObjects: (m.customObjects || []).map(co => ({ ...co })),
        refArrows: (m.refArrows || []).map(r => ({ ...r })),
        labels: (m.labels || []).map(l => ({ ...l })),
        moves: (m.moves || []).map(mv => ({ ...mv }))
      };
    },

    getBounds(resolved) {
      return core.arrayCommon.computeArraySceneBounds(resolved, {
        cell: SORTEDARRAYSET_VISUAL.cell,
        objGap: SORTEDARRAYSET_VISUAL.objGap,
        base: SORTEDARRAYSET_VISUAL,
        structRows: 2,
        structTopPad: 110,
        extraLeft: 205,
        extraRight: 100,
        extraTop: 155,
        extraBottom: 140,
        centerVertically: false
      });
    },

    getFocusBounds(resolved) {
      return this.getBounds(resolved);
    }
  };

  sortedarrayset.SORTEDARRAYSET_VISUAL = SORTEDARRAYSET_VISUAL;
  sortedarrayset.SortedArraySetLayout = SortedArraySetLayout;
})(globalThis);

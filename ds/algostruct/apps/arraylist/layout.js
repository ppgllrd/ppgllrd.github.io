(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const arraylist = (domains.arraylist = domains.arraylist || {});

  const ARRAYLIST_VISUAL = {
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
    transientValueY: 160 - 140,
    structLabelGap: 16,
    listPointerBoxOffsetX: 90,
    listPointerBoxOffsetY: 90,
    listPointerLabelGap: 15,
    listPointerLabelBaselineFromBoxTop: 58 * 0.71,
    dotRadius: 8,
    structFlashRadius: 58 * 0.48,
    indexLabelGap: 12,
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

  const ArrayListLayout = {
    fitGlobalOnStart: false,

    resolve(snap) {
      const m = snap?.meta || {};
      const resolved = {
        ...m,
        cells: cloneItemsWithCoords(m.cells, (c, i) => {
          if (c.x === undefined) c.x = ARRAYLIST_VISUAL.arrayLeftX + i * ARRAYLIST_VISUAL.cellPitch;
          if (c.y === undefined) c.y = ARRAYLIST_VISUAL.arrayTopY;
        }),
        ghosts: cloneItemsWithCoords(m.ghosts, g => {
          if (g.x === undefined) g.x = ARRAYLIST_VISUAL.arrayLeftX + (g.i ?? 0) * ARRAYLIST_VISUAL.cellPitch;
          if (g.y === undefined) g.y = ARRAYLIST_VISUAL.transientValueY;
        }),
        ptrs: cloneItemsWithCoords(m.ptrs, (p, i) => {
          if (p.x === undefined) p.x = ARRAYLIST_VISUAL.arrayLeftX + (p.i ?? 0) * ARRAYLIST_VISUAL.cellPitch;
          if (p.y === undefined) p.y = ARRAYLIST_VISUAL.arrayTopY - 95 - i * (ARRAYLIST_VISUAL.cell + 6);
        }),
        objBoxes: cloneItemsWithCoords(m.objBoxes, o => {
          if (o.x === undefined) o.x = ARRAYLIST_VISUAL.arrayLeftX + (o.i ?? 0) * ARRAYLIST_VISUAL.cellPitch;
          if (o.y === undefined) o.y = ARRAYLIST_VISUAL.arrayTopY;
        }),
        iterators: (m.iterators || []).map(it => ({ ...it })),
        refArrows: (m.refArrows || []).map(r => ({ ...r })),
        labels: (m.labels || []).map(l => ({ ...l })),
        moves: (m.moves || []).map(mv => ({ ...mv }))
      };
      return resolved;
    },

    getBounds(resolved) {
      return core.arrayCommon.computeArraySceneBounds(resolved, {
        cell: ARRAYLIST_VISUAL.cell,
        objGap: ARRAYLIST_VISUAL.objGap,
        base: ARRAYLIST_VISUAL,
        structRows: 2,
        structTopPad: 110,
        extraLeft: 200,
        extraRight: 95,
        extraTop: 145,
        extraBottom: 120,
        centerVertically: false
      });
    },

    getFocusBounds(resolved) {
      return this.getBounds(resolved);
    }
  };

  arraylist.ARRAYLIST_VISUAL = ARRAYLIST_VISUAL;
  arraylist.ArrayListLayout = ArrayListLayout;
})(globalThis);

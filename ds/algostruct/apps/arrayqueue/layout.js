(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const arrayqueue = (domains.arrayqueue = domains.arrayqueue || {});

  const ARRAYQUEUE_VISUAL = {
    cell: 58,
    cellCenter: 29,
    cellPitch: 62,
    objGap: 30,

    rowHeight: 58,
    rowStrokeOffsetY: 58 * 0.04,

    structLeftX: 210,
    structTopY: 170,

    arrayLeftX: 350,
    arrayTopY: 170,

    reallocOldArrayY: 115,
    reallocNewArrayY: 330,
    transientValueY: 45,

    dotRadius: 8,
    structFlashRadius: 58 * 0.48,

    cellCornerRadius: 8,

    stroke: {
      normalWidth: 3,
      highlightWidth: 4,
      arrowHeadLength: 17
    },

    fonts: {
      structLabel: '25px "IBM Plex Mono", monospace',
      ptrLabel: '26px "IBM Plex Mono", monospace',
      indexLabel: '22px "IBM Plex Mono", monospace',
      cellLabel: '26px "IBM Plex Mono", monospace',
      bottomLabel: '22px "IBM Plex Mono", monospace',
      sceneLabel: 'bold 24px "Plus Jakarta Sans", Arial, sans-serif'
    }
  };

  function cloneWithDefaults(items, fn) {
    return (items || []).map((item, idx) => {
      const next = { ...item };
      fn(next, idx);
      return next;
    });
  }

  const ArrayQueueLayout = {
    fitGlobalOnStart: false,

    resolve(snap) {
      const m = snap?.meta || {};
      return {
        ...m,
        cells: cloneWithDefaults(m.cells, (c, i) => {
          if (c.x === undefined) c.x = ARRAYQUEUE_VISUAL.arrayLeftX + i * ARRAYQUEUE_VISUAL.cellPitch;
          if (c.y === undefined) c.y = ARRAYQUEUE_VISUAL.arrayTopY;
        }),
        ghosts: cloneWithDefaults(m.ghosts, g => {
          if (g.x === undefined) g.x = ARRAYQUEUE_VISUAL.arrayLeftX + (g.i ?? 0) * ARRAYQUEUE_VISUAL.cellPitch;
          if (g.y === undefined) g.y = ARRAYQUEUE_VISUAL.transientValueY;
        }),
        ptrs: cloneWithDefaults(m.ptrs, (p, i) => {
          if (p.x === undefined) p.x = ARRAYQUEUE_VISUAL.arrayLeftX + (p.i ?? 0) * ARRAYQUEUE_VISUAL.cellPitch;
          if (p.y === undefined) p.y = ARRAYQUEUE_VISUAL.arrayTopY - 78 - i * 62;
        }),
        labels: (m.labels || []).map(l => ({ ...l })),
        cellLabels: (m.cellLabels || []).map(l => ({ ...l }))
      };
    },

    getBounds(resolved) {
      return core.arrayCommon.computeArraySceneBounds(resolved, {
        cell: ARRAYQUEUE_VISUAL.cell,
        objGap: ARRAYQUEUE_VISUAL.objGap,
        base: ARRAYQUEUE_VISUAL,
        structRows: 4,
        structTopPad: 90,
        extraLeft: 185,
        extraRight: 95,
        extraTop: 120,
        extraBottom: 110,
        wrapArrowExtraBottom: 42,
        centerVertically: false
      });
    },

    getFocusBounds(resolved) {
      return this.getBounds(resolved);
    }
  };

  arrayqueue.ARRAYQUEUE_VISUAL = ARRAYQUEUE_VISUAL;
  arrayqueue.ArrayQueueLayout = ArrayQueueLayout;
})(globalThis);

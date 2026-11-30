(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const arrayqueue = (domains.arrayqueue = domains.arrayqueue || {});

  const ARRAYQUEUE_VISUAL = {
    cell: 40,
    cellCenter: 20,
    cellPitch: 40,
    objGap: 20,
    rowHeight: 40,
    rowStrokeOffsetY: 1.2,
    structLeftX: 210,
    structTopY: 160,
    arrayLeftX: 300,
    arrayTopY: 160,
    reallocOldArrayY: 105,
    reallocNewArrayY: 330,
    transientValueY: 35,
    dotRadius: 6,
    structFlashRadius: 22,
    cellCornerRadius: 7,
    stroke: {
      normalWidth: 2.5,
      highlightWidth: 3.5,
      arrowHeadLength: 12
    },
    fonts: {
      structLabel: '18px "IBM Plex Mono", monospace',
      ptrLabel: '18px "IBM Plex Mono", monospace',
      indexLabel: '18px "IBM Plex Mono", monospace',
      cellLabel: '14px "IBM Plex Mono", monospace',
      bottomLabel: '14px "IBM Plex Mono", monospace',
      sceneLabel: 'bold 19px "Plus Jakarta Sans", Arial, sans-serif'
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

(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const arraystack = (domains.arraystack = domains.arraystack || {});

  const ARRAYSTACK_VISUAL = {
    cell: 58,
    cellCenter: 29,
    cellPitch: 62,
    objGap: 30,

    rowHeight: 58,
    rowStrokeOffsetY: 58 * 0.04,

    structLeftX: 210,
    structTopY: 170,

    arrayLeftX: 300,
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

  const ArrayStackLayout = {
    fitGlobalOnStart: false,

    resolve(snap) {
      const m = snap?.meta || {};
      return {
        ...m,
        cells: cloneWithDefaults(m.cells, (c, i) => {
          if (c.x === undefined) c.x = ARRAYSTACK_VISUAL.arrayLeftX + i * ARRAYSTACK_VISUAL.cellPitch;
          if (c.y === undefined) c.y = ARRAYSTACK_VISUAL.arrayTopY;
        }),
        ghosts: cloneWithDefaults(m.ghosts, g => {
          if (g.x === undefined) g.x = ARRAYSTACK_VISUAL.arrayLeftX + (g.i ?? 0) * ARRAYSTACK_VISUAL.cellPitch;
          if (g.y === undefined) g.y = ARRAYSTACK_VISUAL.transientValueY;
        }),
        ptrs: cloneWithDefaults(m.ptrs, (p, i) => {
          if (p.x === undefined) p.x = ARRAYSTACK_VISUAL.arrayLeftX + (p.i ?? 0) * ARRAYSTACK_VISUAL.cellPitch;
          if (p.y === undefined) p.y = ARRAYSTACK_VISUAL.arrayTopY - 78 - i * 62;
        }),
        labels: (m.labels || []).map(l => ({ ...l })),
        cellLabels: (m.cellLabels || []).map(l => ({ ...l }))
      };
    },

    getBounds(resolved) {
      return core.arrayCommon.computeArraySceneBounds(resolved, {
        cell: ARRAYSTACK_VISUAL.cell,
        objGap: ARRAYSTACK_VISUAL.objGap,
        base: ARRAYSTACK_VISUAL,
        structRows: 2,
        structTopPad: 90,
        extraLeft: 185,
        extraRight: 85,
        extraTop: 120,
        extraBottom: 110,
        centerVertically: false
      });
    },

    getFocusBounds(resolved) {
      return this.getBounds(resolved);
    }
  };

  arraystack.ARRAYSTACK_VISUAL = ARRAYSTACK_VISUAL;
  arraystack.ArrayStackLayout = ArrayStackLayout;
})(globalThis);

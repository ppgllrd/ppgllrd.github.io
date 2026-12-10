(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const arraystack = (domains.arraystack = domains.arraystack || {});
  const S = core.VISUAL_STANDARD;

  const ARRAYSTACK_VISUAL = {
    cell: S.cell,
    cellCenter: S.cellCenter,
    cellPitch: S.arrayPitch,
    objGap: S.objectGap,
    rowHeight: S.struct.rowHeight,
    structLeftX: 210,
    structTopY: 170,
    arrayLeftX: 325,
    arrayTopY: 170,
    reallocOldArrayY: 115,
    reallocNewArrayY: 375,
    transientValueY: 45,
    dotRadius: S.dotR,
    structFlashRadius: S.flashRadius,
    cellCornerRadius: S.radius,
    stroke: S.stroke,
    fonts: S.fonts
  };

  function cloneWithDefaults(items, fn) {
    return (items || []).map((item, idx) => {
      const next = { ...item };
      fn(next, idx);
      return next;
    });
  }

  const ArrayStackLayout = {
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
      maxScale: 1.15
    },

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
          if (p.y === undefined) p.y = ARRAYSTACK_VISUAL.arrayTopY - 78 - i * ARRAYSTACK_VISUAL.cellPitch;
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

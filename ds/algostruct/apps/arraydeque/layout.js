(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const arraydeque = (domains.arraydeque = domains.arraydeque || {});
  const S = core.VISUAL_STANDARD;

  const ARRAYDEQUE_VISUAL = {
    cell: S.cell,
    cellCenter: S.cellCenter,
    cellPitch: S.arrayPitch,
    objGap: S.objectGap,
    rowHeight: S.struct.rowHeight,
    structLeftX: 210,
    structTopY: 170,
    arrayLeftX: 350,
    arrayTopY: 170,
    reallocOldArrayY: 105,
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

  const ArrayDequeLayout = {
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
          if (c.x === undefined) c.x = ARRAYDEQUE_VISUAL.arrayLeftX + i * ARRAYDEQUE_VISUAL.cellPitch;
          if (c.y === undefined) c.y = ARRAYDEQUE_VISUAL.arrayTopY;
        }),
        ghosts: cloneWithDefaults(m.ghosts, g => {
          if (g.x === undefined) g.x = ARRAYDEQUE_VISUAL.arrayLeftX + (g.i ?? 0) * ARRAYDEQUE_VISUAL.cellPitch;
          if (g.y === undefined) g.y = ARRAYDEQUE_VISUAL.transientValueY;
        }),
        ptrs: cloneWithDefaults(m.ptrs, (p, i) => {
          if (p.x === undefined) p.x = ARRAYDEQUE_VISUAL.arrayLeftX + (p.i ?? 0) * ARRAYDEQUE_VISUAL.cellPitch;
          if (p.y === undefined) p.y = ARRAYDEQUE_VISUAL.arrayTopY - 78 - i * ARRAYDEQUE_VISUAL.cellPitch;
        }),
        labels: (m.labels || []).map(l => ({ ...l })),
        cellLabels: (m.cellLabels || []).map(l => ({ ...l }))
      };
    },

    getBounds(resolved) {
      return core.arrayCommon.computeArraySceneBounds(resolved, {
        cell: ARRAYDEQUE_VISUAL.cell,
        objGap: ARRAYDEQUE_VISUAL.objGap,
        base: ARRAYDEQUE_VISUAL,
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

  arraydeque.ARRAYDEQUE_VISUAL = ARRAYDEQUE_VISUAL;
  arraydeque.ArrayDequeLayout = ArrayDequeLayout;
})(globalThis);

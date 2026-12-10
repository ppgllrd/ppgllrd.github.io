(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const arraylist = (domains.arraylist = domains.arraylist || {});
  const S = core.VISUAL_STANDARD;

  const ARRAYLIST_VISUAL = {
    cell: S.cell,
    cellCenter: S.cellCenter,
    cellPitch: S.arrayPitch,
    objGap: S.objectGap,
    rowHeight: S.struct.rowHeight,
    structLeftX: 210,
    structTopY: 160,
    arrayLeftX: 325,
    arrayTopY: 160,
    reallocOldArrayY: 125,
    reallocNewArrayY: 405,
    transientValueY: 160 - 140,
    dotRadius: S.dotR,
    structFlashRadius: S.flashRadius,
    cellCornerRadius: S.radius,
    stroke: S.stroke,
    fonts: S.fonts
  };

  function cloneItemsWithCoords(items, fn) {
    return (items || []).map((item, idx) => {
      const next = { ...item };
      fn(next, idx);
      return next;
    });
  }

  const ArrayListLayout = {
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

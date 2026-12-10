(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const sapq = (domains.sortedarraypriorityqueue = domains.sortedarraypriorityqueue || {});
  const S = core.VISUAL_STANDARD;

  const SORTEDARRAYPRIORITYQUEUE_VISUAL = {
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

  const SortedArrayPriorityQueueLayout = {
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
          if (c.x === undefined) {
            c.x = SORTEDARRAYPRIORITYQUEUE_VISUAL.arrayLeftX + i * SORTEDARRAYPRIORITYQUEUE_VISUAL.cellPitch;
          }
          if (c.y === undefined) c.y = SORTEDARRAYPRIORITYQUEUE_VISUAL.arrayTopY;
        }),
        ghosts: cloneWithDefaults(m.ghosts, g => {
          if (g.x === undefined) {
            g.x = SORTEDARRAYPRIORITYQUEUE_VISUAL.arrayLeftX + (g.i ?? 0) * SORTEDARRAYPRIORITYQUEUE_VISUAL.cellPitch;
          }
          if (g.y === undefined) g.y = SORTEDARRAYPRIORITYQUEUE_VISUAL.transientValueY;
        }),
        objBoxes: cloneWithDefaults(m.objBoxes, o => {
          if (o.x === undefined) {
            o.x = SORTEDARRAYPRIORITYQUEUE_VISUAL.arrayLeftX + (o.i ?? 0) * SORTEDARRAYPRIORITYQUEUE_VISUAL.cellPitch;
          }
          if (o.y === undefined) o.y = SORTEDARRAYPRIORITYQUEUE_VISUAL.arrayTopY;
        }),
        searchBoxes: cloneWithDefaults(m.searchBoxes, sb => {
          if (sb.x === undefined) {
            sb.x = SORTEDARRAYPRIORITYQUEUE_VISUAL.arrayLeftX + (sb.i ?? 0) * SORTEDARRAYPRIORITYQUEUE_VISUAL.cellPitch;
          }
          if (sb.y === undefined) sb.y = SORTEDARRAYPRIORITYQUEUE_VISUAL.arrayTopY - 78;
        }),
        ptrs: cloneWithDefaults(m.ptrs, (p, i) => {
          if (p.x === undefined) {
            p.x = SORTEDARRAYPRIORITYQUEUE_VISUAL.arrayLeftX + (p.i ?? 0) * SORTEDARRAYPRIORITYQUEUE_VISUAL.cellPitch;
          }
          if (p.y === undefined) {
            p.y = SORTEDARRAYPRIORITYQUEUE_VISUAL.arrayTopY - 78 - i * SORTEDARRAYPRIORITYQUEUE_VISUAL.cellPitch;
          }
        }),
        labels: (m.labels || []).map(l => ({ ...l })),
        cellLabels: (m.cellLabels || []).map(l => ({ ...l }))
      };
    },

    getBounds(resolved) {
      return core.arrayCommon.computeArraySceneBounds(resolved, {
        cell: SORTEDARRAYPRIORITYQUEUE_VISUAL.cell,
        objGap: SORTEDARRAYPRIORITYQUEUE_VISUAL.objGap,
        base: SORTEDARRAYPRIORITYQUEUE_VISUAL,
        structRows: 2,
        structTopPad: 90,
        extraLeft: 185,
        extraRight: 95,
        extraTop: 120,
        extraBottom: 125,
        centerVertically: false
      });
    },

    getFocusBounds(resolved) {
      return this.getBounds(resolved);
    }
  };

  sapq.SORTEDARRAYPRIORITYQUEUE_VISUAL = SORTEDARRAYPRIORITYQUEUE_VISUAL;
  sapq.SortedArrayPriorityQueueLayout = SortedArrayPriorityQueueLayout;
})(globalThis);

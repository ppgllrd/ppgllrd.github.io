(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function valueFontSize(value, baseSize = 28) {
    const len = String(value ?? '').length;
    if (len >= 5) return Math.round(baseSize * 0.62);
    if (len === 4) return Math.round(baseSize * 0.74);
    if (len === 3) return Math.round(baseSize * 0.86);
    return baseSize;
  }

  function resolveSemanticColor(colorKey, theme) {
    if (!colorKey) return theme.TEXT_DARK;
    switch (colorKey) {
      case 'dark':
      case 'text':
        return theme.TEXT_DARK;
      case 'muted':
        return theme.ARRAY_MUTED;
      case 'green':
        return theme.GREEN;
      case 'greenLabel':
        return theme.ARRAY_GREEN_LABEL;
      case 'orangeLabel':
        return theme.ARRAY_ORANGE_LABEL;
      case 'red':
        return theme.RED;
      case 'blue':
        return theme.PTR_BLUE;
      case 'purple':
        return theme.LIST_ARROW;
      case 'valText':
        return theme.VAL_TEXT;
      case 'cyanBg':
        return theme.NODE_PTR_BG;
      case 'greenBg':
        return theme.NODE_VAL_BG;
      case 'purpleBg':
        return theme.LIST_BG;
      case 'rangeBg':
        return theme.ARRAY_RANGE_BG;
      default:
        return colorKey;
    }
  }

  function mixById(aList = [], bList = [], t, numericKeys = ['x', 'y'], options = {}) {
    const aMap = new Map(aList.map(item => [item.id, item]));
    const sourceIds = new Set(bList.map(bItem => bItem.fromId).filter(id => id !== undefined));
    const mixed = bList.map(bItem => {
      const aItem = aMap.get(bItem.fromId ?? bItem.id);
      if (!aItem) {
        return { ...bItem };
      }
      const next = { ...bItem };
      for (const k of numericKeys) {
        if (typeof aItem[k] === 'number' && typeof bItem[k] === 'number') {
          next[k] = lerp(aItem[k], bItem[k], t);
        }
      }
      return next;
    });

    const departingLimit = options.keepDepartingUntil ?? (options.keepDepartingGhosts ? 0.999 : 0);
    if (departingLimit > 0 && t < departingLimit) {
      const bIds = new Set(bList.map(item => item.id));
      for (const aItem of aList) {
        if (!bIds.has(aItem.id) && !sourceIds.has(aItem.id)) {
          const fade = options.fadeDeparting ? Math.max(0, 1 - t / departingLimit) : (1 - t);
          mixed.push({ ...aItem, alpha: (aItem.alpha ?? 1) * fade });
        }
      }
    }

    return mixed;
  }

  function mixRefArrows(snapA, snapB, t, cellSize, objGap) {
    const arrowsB = snapB.refArrows || [];
    if (!arrowsB.length) return [];
    const arrowsA = snapA.refArrows || [];
    const boxesA = snapA.objBoxes || [];
    const boxesB = snapB.objBoxes || [];

    return arrowsB.map(rB => {
      const rA = arrowsA.find(
        r => (r.id !== undefined && r.id === rB.id) || (r.id === undefined && rB.id === undefined && r.from === rB.from)
      );
      const objA = rA ? boxesA.find(o => o.id === rA.objId) : null;
      const objB = boxesB.find(o => o.id === rB.objId);
      if (!objA || !objB) return { ...rB };

      const x1 = objA.x + cellSize / 2;
      const y1 = objA.y + cellSize + objGap;
      const x2 = objB.x + cellSize / 2;
      const y2 = objB.y + cellSize + objGap;
      if (rA.objId === rB.objId && Math.abs(x1 - x2) <= 0.01 && Math.abs(y1 - y2) <= 0.01) {
        return { ...rB };
      }
      return {
        ...rB,
        tipX: lerp(x1, x2, t),
        tipY: lerp(y1, y2, t)
      };
    });
  }

  function mixArrayStates(snapA, snapB, t, rawMorphProgress, cellSize, objGap) {
    if (!snapB) return snapA;
    const rawT = rawMorphProgress ?? t;
    const ref = rawT > 0.5 ? snapB : snapA;

    const depOpts = { keepDepartingUntil: 0.85, fadeDeparting: true };
    const cells = mixById(snapA.cells || [], snapB.cells || [], t, ['x', 'y'], depOpts);
    const ghosts = mixById(snapA.ghosts || [], snapB.ghosts || [], t, ['x', 'y'], depOpts);
    const ptrs = mixById(snapA.ptrs || [], snapB.ptrs || [], t, ['x', 'y', 'i'], depOpts);
    const objBoxes = mixById(snapA.objBoxes || [], snapB.objBoxes || [], t, ['x', 'y'], depOpts);
    const iterators = mixById(snapA.iterators || [], snapB.iterators || [], t, ['x', 'y'], depOpts);
    const searchBoxes = mixById(snapA.searchBoxes || [], snapB.searchBoxes || [], t, ['x', 'y'], depOpts);
    const customObjects = mixById(
      snapA.customObjects || [],
      snapB.customObjects || [],
      t,
      ['x', 'y', 'x1', 'y1', 'x2', 'y2'],
      depOpts
    );

    const refArrows = mixRefArrows(snapA, snapB, t, cellSize, objGap);

    const finder =
      snapA.finder && snapB.finder
        ? {
            ...(rawT > 0.5 ? snapB.finder : snapA.finder),
            x: lerp(snapA.finder.x, snapB.finder.x, t),
            y: lerp(snapA.finder.y, snapB.finder.y, t)
          }
        : snapB.finder || null;

    const hideCells = rawT > 0.5;
    const clearHighlights = rawT > 0.02 && rawT < 0.98;
    const flash = k => (clearHighlights ? [] : ref[k] || []);

    return {
      ...ref,
      cells,
      ghosts,
      ptrs,
      objBoxes,
      iterators,
      searchBoxes,
      customObjects,
      refArrows,
      finder,
      labels: rawT > 0.5 ? snapB.labels || [] : snapA.labels || [],
      cellLabels: rawT > 0.5 ? snapB.cellLabels || [] : snapA.cellLabels || [],
      searchCompare: rawT > 0.5 ? snapB.searchCompare : snapA.searchCompare,
      moves: clearHighlights ? [] : rawT > 0.5 ? snapB.moves || [] : snapA.moves || [],
      hideObjectIds: hideCells ? snapB.hideObjectIds || [] : snapA.hideObjectIds || [],
      hideObjectIndices: hideCells ? snapB.hideObjectIndices || [] : snapA.hideObjectIndices || [],
      flashSize: clearHighlights ? false : ref.flashSize,
      flashElements: clearHighlights ? false : ref.flashElements,
      flashFirst: clearHighlights ? false : ref.flashFirst,
      flashLast: clearHighlights ? false : ref.flashLast,
      flashFinder: clearHighlights ? null : ref.flashFinder,
      flashRefDots: flash('flashRefDots'),
      flashObjects: flash('flashObjects'),
      flashCells: flash('flashCells'),
      flashValueCells: flash('flashValueCells'),
      flashCellIds: flash('flashCellIds'),
      crossObjectIds: clearHighlights ? [] : ref.crossObjectIds || [],
      crossObjects: clearHighlights ? [] : ref.crossObjects || [],
      crossCells: clearHighlights ? [] : ref.crossCells || []
    };
  }

  function computeArraySceneBounds(state, opts = {}) {
    const cell = opts.cell || 58;
    const objGap = opts.objGap ?? 30;
    const b = opts.base || {};
    const extraLeft = opts.extraLeft ?? 190;
    const extraRight = opts.extraRight ?? 90;
    const extraTop = opts.extraTop ?? 140;
    const extraBottom = opts.extraBottom ?? 140;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    const add = (x1, y1, x2, y2) => {
      if (x1 < minX) minX = x1;
      if (y1 < minY) minY = y1;
      if (x2 > maxX) maxX = x2;
      if (y2 > maxY) maxY = y2;
    };

    if (!state?.skipStruct && typeof b.structLeftX === 'number' && typeof b.structTopY === 'number') {
      const structRows = opts.structRows || 2;
      add(
        b.structLeftX - extraLeft,
        b.structTopY - (opts.structTopPad ?? 100),
        b.structLeftX + cell + 20,
        b.structTopY + structRows * cell + 20
      );
    }

    for (const cellItem of state?.cells || []) {
      const hasVal = cellItem.v !== '?' && cellItem.v !== null && cellItem.v !== undefined;
      const hasGarbage = cellItem.garbageV !== undefined;
      const bottom = hasVal || hasGarbage ? cellItem.y + cell + objGap + cell + 30 : cellItem.y + cell + 30;
      add(cellItem.x - 16, cellItem.y - 42, cellItem.x + cell + 28, bottom);
    }

    for (const g of state?.ghosts || []) {
      add(g.x - 8, g.y - 8, g.x + cell + 8, g.y + cell + objGap + cell + 12);
    }

    for (const o of state?.objBoxes || []) {
      add(o.x - 8, o.y + cell + objGap - 8, o.x + cell + 8, o.y + cell + objGap + cell + 16);
    }

    for (const p of state?.ptrs || []) {
      add(p.x - 20, p.y - 36, p.x + cell + 20, p.y + cell + 16);
    }

    for (const it of state?.iterators || []) {
      add(it.x - 160, it.y - 24, it.x + cell + 24, it.y + cell + 38 + cell + 20);
    }

    for (const sb of state?.searchBoxes || []) {
      add(sb.x - 16, sb.y - 12, sb.x + cell + 24, sb.y + 32);
    }

    if (state?.finder) {
      const f = state.finder;
      add(f.x - 180, f.y - 105, f.x + cell + 24, f.y + cell * 2 + 24);
    }

    for (const o of state?.customObjects || []) {
      if (o.kind === 'rect' || o.kind === 'roundStrokeRect') {
        add(o.x - 16, o.y - 16, o.x + (o.w || 0) + 16, o.y + (o.h || 0) + 28);
      } else if (o.kind === 'text') {
        add(o.x - 80, o.y - 24, o.x + 80, o.y + 24);
      }
    }

    if (state?.searchCompare) {
      const cmp = state.searchCompare;
      const cx = (b.arrayLeftX ?? 325) + cmp.i * (b.cellPitch ?? 62) + cell / 2;
      const topY = (b.arrayTopY ?? 160) + cell + objGap + cell + 14;
      add(cx - 70, topY - 10, cx + 70, topY + 42);
    }

    if (opts.wrapArrowExtraBottom && state?.size > 1 && state?.first > state?.last) {
      maxY += opts.wrapArrowExtraBottom;
    }

    if (!Number.isFinite(minX)) {
      return { minX: 40, maxX: 760, minY: 40, maxY: 420, hasNodes: true, centerVertically: Boolean(opts.centerVertically) };
    }

    return {
      minX: minX - Math.max(0, extraLeft - 140),
      maxX: maxX + extraRight,
      minY: minY - Math.max(0, extraTop - 100),
      maxY: maxY + extraBottom,
      hasNodes: true,
      centerVertically: Boolean(opts.centerVertically)
    };
  }

  function buildPointerBoxPill(id, label, boxX, boxY, size, fill, dotColor, dotR, labelOffsetX, labelOffsetY, labelFont, theme) {
    return {
      id,
      label,
      labelPosition: 'left',
      labelOffsetX,
      labelOffsetY,
      labelFont,
      labelColor: theme.TEXT_DARK,
      x: boxX,
      y: boxY,
      w: size,
      h: size,
      fill,
      dotColor,
      dotR,
      radius: Math.min(8, Math.round(size * 0.14)),
      alpha: 1
    };
  }

  core.arrayCommon = {
    lerp,
    valueFontSize,
    resolveSemanticColor,
    mixById,
    mixRefArrows,
    mixArrayStates,
    computeArraySceneBounds,
    buildPointerBoxPill
  };
})(globalThis);

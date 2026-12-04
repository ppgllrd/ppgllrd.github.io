(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.carraylist = domains.carraylist || {});
  const { VISUAL } = domain;

  function cloneArrayItems(items) {
    return (items || []).map(item => ({ ...item }));
  }

  function layoutScene(s) {
    (s.cells || []).forEach((c, i) => {
      if (c.x === undefined) c.x = VISUAL.arrayLeftX + i * VISUAL.cellPitch;
      if (c.y === undefined) c.y = VISUAL.arrayTopY;
    });
    (s.ghosts || []).forEach(g => {
      if (g.x === undefined) g.x = VISUAL.arrayLeftX + (g.i ?? 0) * VISUAL.cellPitch;
      if (g.y === undefined) g.y = VISUAL.transientValueY;
    });
    (s.ptrs || []).forEach((p, i) => {
      if (p.x === undefined) p.x = VISUAL.arrayLeftX + (p.i ?? 0) * VISUAL.cellPitch;
      if (p.y === undefined) p.y = VISUAL.arrayTopY - 120 - i * (VISUAL.cell + 6);
    });
  }

  function getSceneBounds(s) {
    const structLeftBound = VISUAL.structLeftX - VISUAL.listPointerBoxOffsetX - 120;
    const b = {
      minX: Math.min(VISUAL.bounds.defaultMinX, structLeftBound),
      minY: VISUAL.bounds.defaultMinY,
      maxX: VISUAL.bounds.defaultMaxX,
      maxY: VISUAL.bounds.defaultMaxY
    };
    if (!s) return b;

    [...(s.cells || []), ...(s.ghosts || [])].forEach(c => {
      b.minX = Math.min(b.minX, c.x - VISUAL.bounds.leftExtra);
      b.maxX = Math.max(b.maxX, c.x + VISUAL.bounds.rightExtra);
      b.minY = Math.min(b.minY, c.y - VISUAL.bounds.topExtra);
      b.maxY = Math.max(b.maxY, c.y + VISUAL.bounds.bottomExtra);
    });
    return b;
  }

  function camera(bounds, width, height) {
    const rawW = bounds.maxX - bounds.minX;
    const rawH = bounds.maxY - bounds.minY;
    let scale = Math.min(1.22, Math.max(0.2, Math.min(
      width / (rawW + 150),
      height / (rawH + 150)
    )));
    const sceneCX = (bounds.minX + bounds.maxX) / 2;
    const sceneCY = (bounds.minY + bounds.maxY) / 2;
    let x = width / 2 - sceneCX * scale;

    const legendSafeLeft = 248;
    const rightSafePad = 28;
    if (width >= 880 && bounds.minX * scale + x < legendSafeLeft) {
      const availW = Math.max(200, width - legendSafeLeft - rightSafePad);
      scale = Math.min(1.22, Math.max(0.2, Math.min(availW / (rawW + 40), height / (rawH + 150))));
      x = legendSafeLeft + availW / 2 - sceneCX * scale;
    }

    return {
      scale,
      x,
      y: height / 2 - sceneCY * scale
    };
  }

  const CArrayListLayout = {
    baseMorphSpeed: 2.5,
    fitGlobalOnStart: true,

    resolve(snapshot) {
      const m = snapshot?.meta || {};
      const scene = {
        ...m,
        cells: m.cells ? cloneArrayItems(m.cells) : undefined,
        ghosts: m.ghosts ? cloneArrayItems(m.ghosts) : undefined,
        ptrs: m.ptrs ? cloneArrayItems(m.ptrs) : undefined,
        labels: m.labels ? cloneArrayItems(m.labels) : undefined,
        moves: m.moves ? cloneArrayItems(m.moves) : undefined
      };
      layoutScene(scene);
      return {
        scene,
        bounds: { ...getSceneBounds(scene), hasNodes: true }
      };
    },

    getBounds(resolved) {
      return resolved?.bounds || { ...getSceneBounds(null), hasNodes: true };
    },

    fitCamera: camera,

    defaultCamera(width, height) {
      return camera(getSceneBounds(null), width, height);
    }
  };

  domain.CArrayListLayout = CArrayListLayout;
  domain.layout = CArrayListLayout;
})(globalThis);

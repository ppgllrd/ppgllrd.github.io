(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.clinkedlist = domains.clinkedlist || {});
  const { VISUAL } = domain;

  function cloneArrayItems(items) {
    return (items || []).map(item => ({ ...item }));
  }

  function getSceneBounds(s) {
    const structLeftBound = VISUAL.struct.x - VISUAL.struct.listPointerBoxOffsetX - 120;
    const b = {
      minX: Math.min(VISUAL.bounds.defaultMinX, structLeftBound),
      minY: VISUAL.bounds.defaultMinY,
      maxX: VISUAL.bounds.defaultMaxX,
      maxY: VISUAL.bounds.defaultMaxY
    };
    if (!s) return b;

    (s.nodes || []).forEach(n => {
      b.minX = Math.min(b.minX, n.x - VISUAL.bounds.nodeLeftPadding);
      b.maxX = Math.max(b.maxX, n.x + VISUAL.bounds.nodeRightPadding);
      b.minY = Math.min(b.minY, n.y - VISUAL.bounds.nodeTopPadding);
      b.maxY = Math.max(b.maxY, n.y + VISUAL.bounds.nodeBottomPadding);
    });

    if (s.pnode) {
      b.minX = Math.min(b.minX, s.pnode.x - VISUAL.bounds.pnodeLeftPadding);
      b.maxX = Math.max(b.maxX, s.pnode.x + VISUAL.bounds.pnodeRightPadding);
      b.minY = Math.min(b.minY, s.pnode.y - VISUAL.bounds.pnodeTopPadding);
      b.maxY = Math.max(b.maxY, s.pnode.y + VISUAL.bounds.pnodeBottomPadding);
    }

    (s.ptrs || []).forEach(p => {
      b.minX = Math.min(b.minX, p.x - VISUAL.bounds.pointerLeftPadding);
      b.maxX = Math.max(b.maxX, p.x + VISUAL.bounds.pointerRightPadding);
      b.minY = Math.min(b.minY, p.y - VISUAL.bounds.pointerTopPadding);
      b.maxY = Math.max(b.maxY, p.y + VISUAL.bounds.pointerBottomPadding);
    });

    return b;
  }

  function camera(bounds, width, height) {
    const rawW = bounds.maxX - bounds.minX;
    const rawH = bounds.maxY - bounds.minY;
    let scale = Math.min(1.25, Math.max(0.2, Math.min(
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
      scale = Math.min(1.25, Math.max(0.2, Math.min(availW / (rawW + 40), height / (rawH + 150))));
      x = legendSafeLeft + availW / 2 - sceneCX * scale;
    }

    return {
      scale,
      x,
      y: height / 2 - sceneCY * scale
    };
  }

  const CLinkedListLayout = {
    baseMorphSpeed: 2.5,
    fitGlobalOnStart: true,

    resolve(snapshot) {
      const m = snapshot?.meta || {};
      const scene = {
        ...m,
        nodes: m.nodes ? cloneArrayItems(m.nodes) : undefined,
        pnode: m.pnode ? { ...m.pnode } : undefined,
        ptrs: m.ptrs ? cloneArrayItems(m.ptrs) : undefined
      };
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

  domain.CLinkedListLayout = CLinkedListLayout;
  domain.layout = CLinkedListLayout;
})(globalThis);

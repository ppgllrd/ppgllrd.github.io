(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.sortedlinkedset = domains.sortedlinkedset || {});
  const { VISUAL } = domain;

  function cloneArray(items) {
    return (items || []).map(item => ({ ...item }));
  }

  function getSceneBounds(s) {
    const c = VISUAL.node.cell;
    const nw = VISUAL.node.width;
    const ey = VISUAL.node.elementYOffset;
    const rowStep = AlgoStruct.core.VISUAL_STANDARD.struct.rowStep;
    const structLeftBound = VISUAL.struct.x - 195;

    const b = {
      minX: Math.min(20, structLeftBound),
      minY: 35,
      maxX: 760,
      maxY: 650
    };
    if (!s) return b;

    (s.nodes || []).forEach(n => {
      b.minX = Math.min(b.minX, n.x - 180);
      b.maxX = Math.max(b.maxX, n.x + nw + 230);
      b.minY = Math.min(b.minY, n.y + ey - 110);
      b.maxY = Math.max(b.maxY, n.y + c + 160);
    });

    if (s.finder) {
      b.minX = Math.min(b.minX, s.finder.x - 200);
      b.maxX = Math.max(b.maxX, s.finder.x + c + 120);
      b.minY = Math.min(b.minY, s.finder.y - 120);
      b.maxY = Math.max(b.maxY, s.finder.y + 2 * rowStep + c + 80);
    }

    if (s.iterator) {
      b.minX = Math.min(b.minX, s.iterator.x - 180);
      b.maxX = Math.max(b.maxX, s.iterator.x + c + 120);
      b.minY = Math.min(b.minY, s.iterator.y - 100);
      b.maxY = Math.max(b.maxY, s.iterator.y + c + 60);
    }

    (s.opLabels || []).forEach(l => {
      b.minX = Math.min(b.minX, l.x - 40);
      b.minY = Math.min(b.minY, l.y - 40);
    });

    (s.opSetStructs || []).forEach(st => {
      b.minX = Math.min(b.minX, st.x - 195);
      b.maxX = Math.max(b.maxX, st.x + c + 140);
      b.minY = Math.min(b.minY, st.y - 120);
      b.maxY = Math.max(b.maxY, st.y + rowStep + c + 80);
    });

    if (s.builderStruct) {
      const bs = s.builderStruct;
      b.minX = Math.min(b.minX, bs.x - 195);
      b.maxX = Math.max(b.maxX, bs.x + c + 140);
      b.minY = Math.min(b.minY, bs.y - 120);
      b.maxY = Math.max(b.maxY, bs.y + 2 * rowStep + c + 80);
    }

    [...(s.nextVars || []), ...(s.localVars || [])].forEach(v => {
      b.minX = Math.min(b.minX, v.x - 120);
      b.maxX = Math.max(b.maxX, v.x + c + 100);
      b.minY = Math.min(b.minY, v.y - 50);
      b.maxY = Math.max(b.maxY, v.y + c + 50);
    });

    return b;
  }

  function camera(bounds, width, height) {
    const rawW = bounds.maxX - bounds.minX;
    const rawH = bounds.maxY - bounds.minY;
    let scale = Math.min(1.25, Math.max(0.2, Math.min(
      width / (rawW + 145),
      height / (rawH + 145)
    )));
    const sceneCX = (bounds.minX + bounds.maxX) / 2;
    const sceneCY = (bounds.minY + bounds.maxY) / 2;
    let x = width / 2 - sceneCX * scale;

    const legendSafeLeft = 248;
    const rightSafePad = 28;
    if (width >= 880 && bounds.minX * scale + x < legendSafeLeft) {
      const availW = Math.max(200, width - legendSafeLeft - rightSafePad);
      scale = Math.min(1.25, Math.max(0.2, Math.min(availW / (rawW + 40), height / (rawH + 145))));
      x = legendSafeLeft + availW / 2 - sceneCX * scale;
    }

    return {
      scale,
      x,
      y: height / 2 - sceneCY * scale
    };
  }

  const SortedLinkedSetLayout = {
    baseMorphSpeed: 2.5,
    fitGlobalOnStart: true,

    resolve(snapshot) {
      const m = snapshot?.meta || {};
      const scene = {
        ...m,
        nodes: m.nodes ? cloneArray(m.nodes) : [],
        finder: m.finder ? { ...m.finder } : undefined,
        iterator: m.iterator ? { ...m.iterator } : undefined,
        opLabels: m.opLabels ? cloneArray(m.opLabels) : undefined,
        opSetStructs: m.opSetStructs ? cloneArray(m.opSetStructs) : undefined,
        builderStruct: m.builderStruct ? { ...m.builderStruct } : undefined,
        nextVars: m.nextVars ? cloneArray(m.nextVars) : undefined,
        localVars: m.localVars ? cloneArray(m.localVars) : undefined,
        greenRefs: m.greenRefs ? [...m.greenRefs] : undefined,
        redRefs: m.redRefs ? [...m.redRefs] : undefined
      };
      return {
        scene,
        bounds: { ...getSceneBounds(scene), hasNodes: true, centerVertically: false }
      };
    },

    getBounds(resolved) {
      return resolved?.bounds || { ...getSceneBounds(null), hasNodes: true, centerVertically: false };
    },

    fitCamera: camera,

    defaultCamera(width, height) {
      return camera(getSceneBounds(null), width, height);
    }
  };

  domain.SortedLinkedSetLayout = SortedLinkedSetLayout;
  domain.layout = SortedLinkedSetLayout;
})(globalThis);

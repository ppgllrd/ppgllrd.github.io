(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.sortedlinkedbag = domains.sortedlinkedbag || {});
  const { VISUAL } = domain;

  function cloneArray(items) {
    return (items || []).map(item => ({ ...item }));
  }

  function getSceneBounds(s) {
    const c = VISUAL.node.cell;
    const nw = VISUAL.node.width;
    const rowStep = AlgoStruct.core.VISUAL_STANDARD.struct.rowStep;
    const topOffset = Math.min(VISUAL.node.entryOffsetY, VISUAL.node.boxOffsetY);
    const elemRight = VISUAL.node.elemBoxOffsetX + VISUAL.node.elemBoxWidth;
    const elemLeft = VISUAL.node.elemBoxOffsetX;
    const structLeftBound = VISUAL.struct.x - 195;

    const b = {
      minX: Math.min(20, structLeftBound),
      minY: VISUAL.list.originY + topOffset - 60,
      maxX: 880,
      maxY: Math.max(VISUAL.struct.y + 2 * rowStep + c + 80, VISUAL.finder.y + 2 * rowStep + c + 60, 800)
    };
    if (!s) return b;

    (s.nodes || []).forEach(n => {
      b.minX = Math.min(b.minX, n.x + Math.min(elemLeft, 0) - 80);
      b.maxX = Math.max(b.maxX, n.x + Math.max(nw, elemRight) + 120);
      b.minY = Math.min(b.minY, n.y + topOffset - 50);
      b.maxY = Math.max(b.maxY, n.y + c + 120);
    });

    if (s.finder) {
      b.minX = Math.min(b.minX, s.finder.x - 200);
      b.maxX = Math.max(b.maxX, s.finder.x + c + 120);
      b.minY = Math.min(b.minY, s.finder.y - 120);
      b.maxY = Math.max(b.maxY, s.finder.y + 2 * rowStep + c + 60);
    }

    if (s.iterator) {
      b.minX = Math.min(b.minX, s.iterator.x - 200);
      b.maxX = Math.max(b.maxX, s.iterator.x + c + 120);
      b.minY = Math.min(b.minY, s.iterator.y - 120);
      b.maxY = Math.max(b.maxY, s.iterator.y + rowStep + c + 70);
    }

    if (s.newNodeVar) {
      b.minX = Math.min(b.minX, s.newNodeVar.x - 90);
      b.maxX = Math.max(b.maxX, s.newNodeVar.x + c + 90);
      b.maxY = Math.max(b.maxY, s.newNodeVar.y + c + 60);
    }

    return b;
  }

  const SortedLinkedBagLayout = {
    baseMorphSpeed: 2.5,
    cameraPolicy: {
      profile: 'horizontalFlow',
      padX: 110,
      padY: 110,
      safePadX: 40,
      minScale: 0.25,
      maxScale: 1.25,
      legendSafeLeft: 0,
      defaultBounds: () => getSceneBounds(null)
    },

    resolve(snapshot) {
      const m = snapshot?.meta || snapshot || {};
      const scene = {
        ...m,
        nodes: m.nodes ? cloneArray(m.nodes) : [],
        finder: m.finder ? { ...m.finder } : undefined,
        iterator: m.iterator ? { ...m.iterator } : undefined,
        newNodeVar: m.newNodeVar ? { ...m.newNodeVar } : undefined,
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
    }
  };

  domain.SortedLinkedBagLayout = SortedLinkedBagLayout;
  domain.layout = SortedLinkedBagLayout;
})(globalThis);

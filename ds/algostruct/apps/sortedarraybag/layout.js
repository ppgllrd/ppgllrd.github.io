(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.sortedarraybag = domains.sortedarraybag || {});
  const { VISUAL } = domain;

  function cloneArray(items) {
    return (items || []).map(item => ({ ...item }));
  }

  function getSceneBounds(s) {
    const c = VISUAL.cell;
    const nw = VISUAL.nodeW;
    const rowStep = AlgoStruct.core.VISUAL_STANDARD.struct.rowStep;
    const headerOY = AlgoStruct.core.VISUAL_STANDARD.struct.headerOffsetY;
    const elemRight = VISUAL.elemOffsetX + VISUAL.elemWidth;
    const elemLeft = VISUAL.elemOffsetX;

    const b = {
      minX: VISUAL.structX - 200,
      minY: VISUAL.searchPillBaseY - 2 * VISUAL.searchPillStepY - 36,
      maxX: VISUAL.arrayX + Math.max(6 * VISUAL.cellPitch, 4 * VISUAL.entryStep) + 80,
      maxY: Math.max(
        VISUAL.entryY + VISUAL.entryBoxOffsetY + c + 85,
        VISUAL.finderY + rowStep + c + 60,
        740
      )
    };

    if (!s) return b;

    const slotCount = (s.slots || []).length;
    if (slotCount > 0) {
      b.maxX = Math.max(b.maxX, VISUAL.arrayX + slotCount * VISUAL.cellPitch + 60);
    }
    if (s.newSlots && s.newSlots.length > 0) {
      b.maxX = Math.max(b.maxX, VISUAL.arrayX + s.newSlots.length * VISUAL.cellPitch + 60);
      b.maxY = Math.max(b.maxY, (s.newArrayY ?? VISUAL.reallocNewArrayY) + c + 80);
    }

    for (const en of s.entries || []) {
      b.minX = Math.min(b.minX, en.x + Math.min(elemLeft, 0) - 40);
      b.maxX = Math.max(b.maxX, en.x + Math.max(nw, elemRight) + 60);
      b.maxY = Math.max(b.maxY, en.y + VISUAL.entryBoxOffsetY + c + 85);
    }

    for (const sb of s.searchBoxes || []) {
      b.minX = Math.min(b.minX, sb.x - 50);
      b.maxX = Math.max(b.maxX, sb.x + c + 50);
      b.minY = Math.min(b.minY, sb.y - 24);
    }

    if (s.finder) {
      b.minX = Math.min(b.minX, s.finder.x - 200);
      b.maxY = Math.max(b.maxY, s.finder.y + rowStep + c + 60);
    }

    if (s.iterator) {
      b.minX = Math.min(b.minX, s.iterator.x - 210);
      b.minY = Math.min(b.minY, s.iterator.y + headerOY - 36);
      b.maxX = Math.max(b.maxX, s.iterator.x + c + 60);
      b.maxY = Math.max(b.maxY, s.iterator.y + rowStep + c + 50);
    }

    if (s.newEntryVar) {
      b.minX = Math.min(b.minX, s.newEntryVar.x - 110);
      b.maxX = Math.max(b.maxX, s.newEntryVar.x + c + 60);
    }

    return b;
  }

  const SortedArrayBagLayout = {
    baseMorphSpeed: 2.5,
    cameraPolicy: {
      profile: 'horizontalFlow',
      padX: 100,
      padY: 95,
      safePadX: 36,
      minScale: 0.25,
      maxScale: 1.25,
      legendSafeLeft: 0,
      defaultBounds: () => getSceneBounds(null)
    },

    resolve(snapshot) {
      const m = snapshot?.meta || snapshot || {};
      const scene = {
        ...m,
        slots: cloneArray(m.slots),
        newSlots: m.newSlots ? cloneArray(m.newSlots) : null,
        entries: cloneArray(m.entries),
        searchBoxes: cloneArray(m.searchBoxes),
        searchCompare: m.searchCompare ? { ...m.searchCompare } : null,
        finder: m.finder ? { ...m.finder } : undefined,
        newEntryVar: m.newEntryVar ? { ...m.newEntryVar } : undefined,
        iterator: m.iterator ? { ...m.iterator } : undefined,
        greenSlots: m.greenSlots ? [...m.greenSlots] : [],
        redSlots: m.redSlots ? [...m.redSlots] : [],
        greenNewSlots: m.greenNewSlots ? [...m.greenNewSlots] : [],
        redNewSlots: m.redNewSlots ? [...m.redNewSlots] : [],
        greenRefs: m.greenRefs ? [...m.greenRefs] : [],
        redRefs: m.redRefs ? [...m.redRefs] : [],
        flashSlots: m.flashSlots ? [...m.flashSlots] : [],
        flashNewSlots: m.flashNewSlots ? [...m.flashNewSlots] : []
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

  domain.SortedArrayBagLayout = SortedArrayBagLayout;
  domain.layout = SortedArrayBagLayout;
})(globalThis);

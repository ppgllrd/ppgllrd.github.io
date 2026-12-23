(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.separatechaininggeneric = domains.separatechaininggeneric || {});
  const S = core.VISUAL_STANDARD;

  // Compact Proposal 3 + 4 geometry:
  // Each bucket column hosts horizontal [next | elem*] compact pointer cells
  // with `next` aligned directly on the bucket spine (dotX), and an external
  // element box hanging cleanly below-right under `elem*`.
  const NODE_PTR_W = 25;
  const NODE_ELEM_PTR_W = 25;
  const NODE_CELL_GAP = 2;
  const NODE_H = 25;
  const ELEM_GAP = 15;
  const ELEM_BOX_W = 35;
  const ELEM_BOX_H = 30;
  const ARRAY_GAP = 6;

  const VISUAL = Object.freeze({
    arrayCellSize: S.cell,
    arrayGap: ARRAY_GAP,
    arrayPitch: S.cell + ARRAY_GAP,
    bucketToNodeGap: 25,
    nodePtrW: NODE_PTR_W,
    nodeElemPtrW: NODE_ELEM_PTR_W,
    nodeCellGap: NODE_CELL_GAP,
    nodeWidth: NODE_PTR_W + NODE_CELL_GAP + NODE_ELEM_PTR_W,
    nodeH: NODE_H,
    elemGap: ELEM_GAP,
    elemBoxW: ELEM_BOX_W,
    elemBoxH: ELEM_BOX_H,
    // Center of elem* cell relative to spineX (= next cell center):
    // nextHalf (15) + gap (2) + elemHalf (15) = 32
    elemOffsetX: NODE_PTR_W / 2 + NODE_CELL_GAP + NODE_ELEM_PTR_W / 2,
    nodeTotalH: NODE_H + ELEM_GAP + ELEM_BOX_H,
    nodeVerticalStep: NODE_H + ELEM_GAP + ELEM_BOX_H + 10,
    nodeArrowHead: 12,
    dotR: 4.5,
    leftPanelW: 135,
    rehashGap: 180,
    baseY: -60,
    structW: S.struct.cellW,
    structRowH: S.struct.cellH,
    structRowGap: S.struct.rowGap,
    structRowStep: S.struct.rowStep
  });

  function arrayWidth(capacity) {
    return capacity > 0 ? capacity * VISUAL.arrayPitch - VISUAL.arrayGap : 0;
  }

  function getSnapshotBounds(scene) {
    const meta = scene?.meta || {};
    const data = scene?.tableData;
    const L = VISUAL;

    if (!data) {
      return { minX: -480, maxX: 300, minY: -220, maxY: 185 };
    }

    const rightOverhang = Math.max(0, L.elemOffsetX + L.elemBoxW / 2 - L.arrayCellSize / 2);

    if (meta.rehashMode) {
      const oldW = arrayWidth(meta.oldCapacity);
      const newW = arrayWidth(data.capacity);
      const totalRehashW = oldW + L.rehashGap + newW;
      const startX = -totalRehashW / 2;
      const baseY = L.baseY + 90;
      const oldMaxDepth = (meta.oldTable || []).reduce((m, l) => Math.max(m, l ? l.length : 0), 0);
      const globalMaxDepth = Math.max(data.maxDepth || 0, oldMaxDepth);

      return {
        minX: startX - 36,
        maxX: startX + totalRehashW + rightOverhang + 36,
        minY: baseY - 64,
        maxY: baseY + L.arrayCellSize + L.bucketToNodeGap + globalMaxDepth * L.nodeVerticalStep + 30
      };
    }

    const arrayW = arrayWidth(data.capacity);
    const totalW = L.leftPanelW + arrayW;
    const startX = -totalW / 2 + L.leftPanelW;
    const sx = startX - L.leftPanelW;
    const visibleDepth = Math.max(0, data.maxDepth || 0);
    const structBottomY = L.baseY + 2 * L.structRowStep + L.structRowH;
    const listStartY = L.baseY + L.arrayCellSize + L.bucketToNodeGap;
    const listBottomY = visibleDepth > 0
      ? listStartY + (visibleDepth - 1) * L.nodeVerticalStep + L.nodeTotalH
      : listStartY;
    const contentBottomY = Math.max(structBottomY, listBottomY);
    const maxY = meta.iterator
      ? contentBottomY + 58 + S.cell + 76
      : Math.max(structBottomY + 24, listStartY + visibleDepth * L.nodeVerticalStep + 24);

    return {
      minX: sx - 275,
      maxX: startX + arrayW + rightOverhang + (meta.iterator ? 64 : 40),
      minY: L.baseY - 150,
      maxY
    };
  }

  const SeparateChainingGenericLayout = {
    VISUAL,
    cameraPolicy: {
      profile: 'horizontalFlow',
      padX: 60,
      padY: 60,
      safePadX: 24,
      minScale: 0.15,
      maxScale: 1.2,
      safeMaxScale: 1.8,
      defaultBounds: () =>
        getSnapshotBounds({ tableData: new domain.SeparateChainingHashTable().getSnapshotData(), meta: {} })
    },
    getSnapshotBounds,
    arrayWidth,

    resolve(snap) {
      const scene = {
        tableData: snap?.state,
        meta: snap?.meta || {}
      };
      return {
        scene,
        bounds: { ...getSnapshotBounds(scene), hasNodes: true }
      };
    },

    getBounds(resolved) {
      return resolved?.bounds || { ...getSnapshotBounds(null), hasNodes: true };
    }
  };

  domain.VISUAL = VISUAL;
  domain.SeparateChainingGenericLayout = SeparateChainingGenericLayout;
  domain.layout = SeparateChainingGenericLayout;
})(globalThis);

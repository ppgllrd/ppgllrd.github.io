(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.separatechainingbag = domains.separatechainingbag || {});
  const S = core.VISUAL_STANDARD;

  // Compact vertical hierarchy per Node<Entry<T>>:
  //   Node [next* | elem*] (24 + 2 + 24 = 50 x 24), next* aligned on bucket spineX
  //   -> elem* drops vertically to Entry<T> [elem* | count] (24 + 4 + 26 = 54 x 24) at y + 38
  //   -> entry.elem* (purple, borderless) drops vertically to Element (36 x 26) at y + 76
  //   Neighbor bucket columns sit at pitch 90px (13px open channel between col[i].Entry and col[i+1].Node).
  const NODE_PTR_W = 24;
  const NODE_ELEM_PTR_W = 24;
  const NODE_CELL_GAP = 2;
  const NODE_H = 24;
  const ENTRY_GAP_Y = 14;
  const ENTRY_PTR_W = 24;
  const ENTRY_COUNT_W = 26;
  const ENTRY_CELL_GAP = 4;
  const ENTRY_W = ENTRY_PTR_W + ENTRY_CELL_GAP + ENTRY_COUNT_W;
  const ENTRY_H = 24;
  const ENTRY_LEFT_OFFSET_X = 11;
  const ELEM_GAP_Y = 14;
  const ELEM_BOX_W = 36;
  const ELEM_BOX_H = 26;
  const ARRAY_GAP = 32;

  const ENTRY_OFFSET_Y = NODE_H + ENTRY_GAP_Y;
  const ELEM_OFFSET_Y = ENTRY_OFFSET_Y + ENTRY_H + ELEM_GAP_Y;
  const NODE_TOTAL_H = ELEM_OFFSET_Y + ELEM_BOX_H;
  const ELEM_DOT_OFFSET_X = ENTRY_LEFT_OFFSET_X + ENTRY_PTR_W / 2;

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
    nodeElemDotOffsetX: NODE_PTR_W / 2 + NODE_CELL_GAP + NODE_ELEM_PTR_W / 2,
    entryGapY: ENTRY_GAP_Y,
    entryOffsetY: ENTRY_OFFSET_Y,
    entryLeftOffsetX: ENTRY_LEFT_OFFSET_X,
    entryPtrW: ENTRY_PTR_W,
    entryCountW: ENTRY_COUNT_W,
    entryCellGap: ENTRY_CELL_GAP,
    entryW: ENTRY_W,
    entryH: ENTRY_H,
    elemGapY: ELEM_GAP_Y,
    elemOffsetY: ELEM_OFFSET_Y,
    elemDotOffsetX: ELEM_DOT_OFFSET_X,
    elemLeftOffsetX: ELEM_DOT_OFFSET_X - ELEM_BOX_W / 2,
    elemBoxW: ELEM_BOX_W,
    elemBoxH: ELEM_BOX_H,
    nodeTotalH: NODE_TOTAL_H,
    nodeVerticalStep: NODE_TOTAL_H + 16,
    nodeArrowHead: 10,
    entryArrowHead: 8,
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
      return { minX: -480, maxX: 340, minY: -220, maxY: 280 };
    }

    const rightOverhang = Math.max(
      0,
      L.entryLeftOffsetX + L.entryW - L.arrayCellSize / 2,
      L.elemLeftOffsetX + L.elemBoxW - L.arrayCellSize / 2
    );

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
    const structBottomY = L.baseY + 3 * L.structRowStep + L.structRowH;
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
      maxX: startX + arrayW + rightOverhang + (meta.iterator ? S.cell + 76 : 40),
      minY: L.baseY - 150,
      maxY
    };
  }

  const SeparateChainingBagLayout = {
    VISUAL,
    cameraPolicy: {
      profile: 'horizontalFlow',
      padX: 60,
      padY: 60,
      safePadX: 24,
      minScale: 0.14,
      maxScale: 1.15,
      safeMaxScale: 1.7,
      defaultBounds: () =>
        getSnapshotBounds({ tableData: new domain.SeparateChainingHashBag().getSnapshotData(), meta: {} })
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
  domain.SeparateChainingBagLayout = SeparateChainingBagLayout;
  domain.layout = SeparateChainingBagLayout;
})(globalThis);

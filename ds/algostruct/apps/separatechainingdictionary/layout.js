(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.separatechainingdictionary = domains.separatechainingdictionary || {});
  const S = core.VISUAL_STANDARD;

  // Option 1 (Staggered Vertical Cascade):
  //   Node [next* | elem*] (24 + 2 + 24 = 50 x 24), next* aligned on bucket spineX
  //   -> elem* drops vertically to Entry<K, V> [key* | val*] (24 + 4 + 24 = 52 x 24)
  //   -> key* drops vertically to Key (32 x 26) at y + 76 (clears next* spine by 7px)
  //   -> val* drops vertically staggered to Value (32 x 26) at y + 114 (clears Key by 12px)
  //   Neighbor bucket columns sit at pitch 92px (13px open channel between col[i].Value and col[i+1].Node).
  const NODE_PTR_W = 24;
  const NODE_ELEM_PTR_W = 24;
  const NODE_CELL_GAP = 2;
  const NODE_H = 24;
  const ENTRY_GAP_Y = 14;
  const ENTRY_PTR_W = 24;
  const ENTRY_CELL_GAP = 4;
  const ENTRY_W = ENTRY_PTR_W + ENTRY_CELL_GAP + ENTRY_PTR_W;
  const ENTRY_H = 24;
  const ENTRY_LEFT_OFFSET_X = 11;
  const KEY_GAP_Y = 14;
  const KEY_BOX_W = 32;
  const KEY_BOX_H = 26;
  const VAL_GAP_Y = 12;
  const VAL_BOX_W = 32;
  const VAL_BOX_H = 26;
  const ARRAY_GAP = 34;

  const ENTRY_OFFSET_Y = NODE_H + ENTRY_GAP_Y;
  const KEY_OFFSET_Y = ENTRY_OFFSET_Y + ENTRY_H + KEY_GAP_Y;
  const VAL_OFFSET_Y = KEY_OFFSET_Y + KEY_BOX_H + VAL_GAP_Y;
  const NODE_TOTAL_H = VAL_OFFSET_Y + VAL_BOX_H;

  const KEY_DOT_OFFSET_X = ENTRY_LEFT_OFFSET_X + ENTRY_PTR_W / 2;
  const VAL_DOT_OFFSET_X = ENTRY_LEFT_OFFSET_X + ENTRY_PTR_W + ENTRY_CELL_GAP + ENTRY_PTR_W / 2;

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
    elemDotOffsetX: NODE_PTR_W / 2 + NODE_CELL_GAP + NODE_ELEM_PTR_W / 2,
    entryGapY: ENTRY_GAP_Y,
    entryOffsetY: ENTRY_OFFSET_Y,
    entryLeftOffsetX: ENTRY_LEFT_OFFSET_X,
    entryPtrW: ENTRY_PTR_W,
    entryCellGap: ENTRY_CELL_GAP,
    entryW: ENTRY_W,
    entryH: ENTRY_H,
    keyGapY: KEY_GAP_Y,
    keyOffsetY: KEY_OFFSET_Y,
    keyDotOffsetX: KEY_DOT_OFFSET_X,
    keyLeftOffsetX: KEY_DOT_OFFSET_X - KEY_BOX_W / 2,
    keyBoxW: KEY_BOX_W,
    keyBoxH: KEY_BOX_H,
    valGapY: VAL_GAP_Y,
    valOffsetY: VAL_OFFSET_Y,
    valDotOffsetX: VAL_DOT_OFFSET_X,
    valLeftOffsetX: VAL_DOT_OFFSET_X - VAL_BOX_W / 2,
    valBoxW: VAL_BOX_W,
    valBoxH: VAL_BOX_H,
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
      return { minX: -480, maxX: 340, minY: -220, maxY: 260 };
    }

    const rightOverhang = Math.max(0, L.valLeftOffsetX + L.valBoxW - L.arrayCellSize / 2);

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

  const SeparateChainingDictLayout = {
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
        getSnapshotBounds({ tableData: new domain.SeparateChainingHashDictionary().getSnapshotData(), meta: {} })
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
  domain.SeparateChainingDictLayout = SeparateChainingDictLayout;
  domain.layout = SeparateChainingDictLayout;
})(globalThis);

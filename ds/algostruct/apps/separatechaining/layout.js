(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = (AlgoStruct.core = AlgoStruct.core || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.separatechaining = domains.separatechaining || {});
  const S = core.VISUAL_STANDARD;

  const VISUAL = Object.freeze({
    arrayCellSize: S.cell,
    arrayGap: S.arrayGap,
    arrayPitch: S.arrayPitch,
    bucketToNodeGap: 26,
    nodeWidth: 46,
    nodeBoxH: 32,
    nodeGap: 2,
    nodePtrH: 18,
    nodeVerticalStep: 74,
    nodeArrowHead: Math.round(S.stroke.arrowHeadLength * 0.8),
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
      return { minX: -430, maxX: 250, minY: -220, maxY: 165 };
    }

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
        maxX: startX + totalRehashW + 36,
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
    const nodeTotalH = L.nodeBoxH + L.nodeGap + L.nodePtrH;
    const listStartY = L.baseY + L.arrayCellSize + L.bucketToNodeGap;
    const listBottomY = visibleDepth > 0
      ? listStartY + (visibleDepth - 1) * L.nodeVerticalStep + nodeTotalH
      : listStartY;
    const contentBottomY = Math.max(structBottomY, listBottomY);
    const maxY = meta.iterator
      ? contentBottomY + 58 + S.cell + 76
      : Math.max(structBottomY + 24, listStartY + visibleDepth * L.nodeVerticalStep + 24);

    return {
      minX: sx - 275,
      maxX: startX + arrayW + (meta.iterator ? 64 : 40),
      minY: L.baseY - 150,
      maxY
    };
  }

  const SeparateChainingLayout = {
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
  domain.SeparateChainingLayout = SeparateChainingLayout;
  domain.layout = SeparateChainingLayout;
})(globalThis);

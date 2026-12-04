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
    const listBottomY = L.baseY + L.arrayCellSize + L.bucketToNodeGap + visibleDepth * L.nodeVerticalStep;

    return {
      minX: sx - 275,
      maxX: startX + arrayW + 40,
      minY: L.baseY - 150,
      maxY: Math.max(structBottomY + 24, listBottomY + 24)
    };
  }

  function camera(bounds, width, height) {
    const rawW = bounds.maxX - bounds.minX;
    const rawH = bounds.maxY - bounds.minY;
    let scale = Math.max(0.15, Math.min(1.2,
      width / (rawW + 60),
      height / (rawH + 60)
    ));
    const sceneCX = (bounds.minX + bounds.maxX) / 2;
    const sceneCY = (bounds.minY + bounds.maxY) / 2;
    let x = width / 2 - sceneCX * scale;

    const legendSafeLeft = 248;
    const rightSafePad = 28;
    if (width >= 880 && bounds.minX * scale + x < legendSafeLeft) {
      const availW = Math.max(200, width - legendSafeLeft - rightSafePad);
      scale = Math.max(0.15, Math.min(1.8, Math.min(availW / (rawW + 24), height / (rawH + 60))));
      x = legendSafeLeft + availW / 2 - sceneCX * scale;
    }

    return {
      scale,
      x,
      y: height / 2 - sceneCY * scale
    };
  }

  const SeparateChainingLayout = {
    VISUAL,
    fitGlobalOnStart: true,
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
    },

    fitCamera: camera,

    defaultCamera(width, height) {
      const table = new domain.SeparateChainingHashTable();
      return camera(getSnapshotBounds({ tableData: table.getSnapshotData(), meta: {} }), width, height);
    }
  };

  domain.VISUAL = VISUAL;
  domain.SeparateChainingLayout = SeparateChainingLayout;
  domain.layout = SeparateChainingLayout;
})(globalThis);

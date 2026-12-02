(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.separatechaining = domains.separatechaining || {});

  const VISUAL = Object.freeze({
    arrayCellSize: 44,
    nodeWidth: 38,
    nodeBoxH: 30,
    nodePtrH: 20,
    nodeVerticalStep: 66,
    leftPanelW: 100,
    rehashGap: 180,
    baseY: -90,
    structW: 44,
    structRowH: 40
  });

  function getSnapshotBounds(scene) {
    const meta = scene?.meta || {};
    const data = scene?.tableData;
    const L = VISUAL;

    if (!data) {
      return { minX: -280, maxX: 220, minY: -240, maxY: 160 };
    }

    if (meta.rehashMode) {
      const oldW = meta.oldCapacity * L.arrayCellSize;
      const newW = data.capacity * L.arrayCellSize;
      const totalRehashW = oldW + L.rehashGap + newW;
      const startX = -totalRehashW / 2;
      const oldMaxDepth = (meta.oldTable || []).reduce((m, l) => Math.max(m, l ? l.length : 0), 0);
      const globalMaxDepth = Math.max(data.maxDepth || 0, oldMaxDepth);

      return {
        minX: startX - 30,
        maxX: startX + totalRehashW + 30,
        minY: L.baseY - 60,
        maxY: L.baseY + L.arrayCellSize + 150 + globalMaxDepth * L.nodeVerticalStep
      };
    }

    const arrayW = data.capacity * L.arrayCellSize;
    const totalW = L.leftPanelW + arrayW;
    const startX = -totalW / 2 + L.leftPanelW;
    const visibleDepth = Math.max(0, data.maxDepth || 0);

    return {
      minX: startX - L.leftPanelW - 125,
      maxX: startX + arrayW + 40,
      minY: L.baseY - 150,
      maxY: L.baseY + Math.max(135, L.arrayCellSize + 40 + visibleDepth * L.nodeVerticalStep)
    };
  }

  function camera(bounds, width, height) {
    const rawW = bounds.maxX - bounds.minX;
    const rawH = bounds.maxY - bounds.minY;
    let scale = Math.max(0.15, Math.min(1.8,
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

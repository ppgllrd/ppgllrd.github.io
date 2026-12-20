(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const core = AlgoStruct.core;
  const domain = (AlgoStruct.domains.circulardoublelinkedlist = AlgoStruct.domains.circulardoublelinkedlist || {});
  const { V } = core.linkedJava;
  const DOUBLE_NODE_W = 182;
  const DOUBLE_STEP = 260;

  function bounds(scene) {
    let minX = 20, maxX = 760, minY = -20, maxY = 560;
    for (const n of scene?.nodes || []) {
      minX = Math.min(minX, n.x - 160);
      maxX = Math.max(maxX, n.x + DOUBLE_NODE_W + 170);
      minY = Math.min(minY, n.y + V.elemOffsetY - 110);
      maxY = Math.max(maxY, n.y + V.cell + 150);
    }
    for (const g of Object.values(scene?.ghosts || {})) {
      minX = Math.min(minX, g.x - 160);
      maxX = Math.max(maxX, g.x + DOUBLE_NODE_W + 170);
      minY = Math.min(minY, g.y + V.elemOffsetY - 110);
      maxY = Math.max(maxY, g.y + V.cell + 150);
    }
    for (const p of scene?.ptrs || []) {
      minX = Math.min(minX, p.x - 90);
      maxX = Math.max(maxX, p.x + V.ptrW + 90);
      minY = Math.min(minY, p.y - 60);
    }
    if (scene?.pnode) {
      minX = Math.min(minX, scene.pnode.x - 130);
      maxX = Math.max(maxX, scene.pnode.x + V.ptrW + 90);
      minY = Math.min(minY, scene.pnode.y - 100);
      maxY = Math.max(maxY, scene.pnode.y + V.ptrH + 120);
    }
    if (scene?.iterator) {
      minX = Math.min(minX, scene.iterator.x - 200);
      maxX = Math.max(maxX, scene.iterator.x + V.ptrW + 90);
      minY = Math.min(minY, scene.iterator.y - 110);
    }
    return { minX, maxX, minY, maxY, hasNodes: true, centerVertically: false };
  }

  domain.layout = {
    cameraPolicy: {
      profile: 'horizontalFlow',
      padX: 120,
      padY: 100,
      minScale: 0.2,
      maxScale: 1.18,
      legendSafeLeft: 0,
      defaultBounds: () => bounds(null)
    },
    resolve(snapshot) {
      const st = snapshot?.meta || snapshot?.state || {};
      const nodes = (st.nodes || []).map((n, i) => ({
        ...n,
        x: n.x ?? V.originX + i * DOUBLE_STEP,
        y: n.y ?? V.originY
      }));
      const scene = { ...st, nodes };
      return { ...scene, bounds: bounds(scene) };
    },
    getBounds(scene) { return scene?.bounds || bounds(null); }
  };

  domain.themes = core.CORE_THEMES;
})(globalThis);

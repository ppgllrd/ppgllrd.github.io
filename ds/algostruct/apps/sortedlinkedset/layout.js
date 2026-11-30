(function (root) {
  const domain = root.AlgoStruct.domains.sortedlinkedset;
  const fallback = { minX: 20, minY: 35, maxX: 760, maxY: 650 };
  function camera(bounds, width, height) {
    const scale = Math.min(1.25, Math.max(0.2, Math.min(
      width / (bounds.maxX - bounds.minX + 145),
      height / (bounds.maxY - bounds.minY + 145)
    )));
    return {
      scale,
      x: width / 2 - (bounds.minX + bounds.maxX) / 2 * scale,
      y: height / 2 - (bounds.minY + bounds.maxY) / 2 * scale
    };
  }
  domain.layout = {
    fitGlobalOnStart: true,
    resolve(snapshot) {
      const bounds = domain.createView().scene(snapshot.meta).bounds;
      return { snapshot: snapshot.meta, bounds: { ...bounds, hasNodes: true } };
    },
    getBounds(resolved) { return resolved?.bounds || { ...fallback, hasNodes: true }; },
    fitCamera: camera,
    defaultCamera(width, height) { return camera(fallback, width, height); }
  };
})(globalThis);

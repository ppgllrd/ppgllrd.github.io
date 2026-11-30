(function (root) {
  const stack = root.AlgoStruct.domains.linkedstack;
  const { V, LinkedJavaLayout } = root.AlgoStruct.core.linkedJava;

  function getBounds(s) {
    let minX = 20, maxX = 760, minY = 20, maxY = 560;
    for (const n of s?.nodes || []) {
      minX = Math.min(minX, n.x - 160);
      maxX = Math.max(maxX, n.x + V.nodeW + 170);
      minY = Math.min(minY, n.y + V.elemOffsetY - 80);
      maxY = Math.max(maxY, n.y + V.cell + 140);
    }
    if (s?.pnode) {
      minX = Math.min(minX, s.pnode.x - 130);
      maxX = Math.max(maxX, s.pnode.x + V.ptrW + 90);
      minY = Math.min(minY, s.pnode.y - 60);
    }
    return { minX, maxX, minY, maxY, hasNodes: true, centerVertically: false };
  }

  stack.layout = {
    ...LinkedJavaLayout,
    resolve(snapshot) {
      const scene = LinkedJavaLayout.resolve({ state: snapshot.meta });
      return { ...scene, bounds: getBounds(scene) };
    },
    getBounds(scene) {
      return scene?.bounds || getBounds(null);
    }
  };
})(globalThis);

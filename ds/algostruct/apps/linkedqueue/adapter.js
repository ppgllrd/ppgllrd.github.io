(function (root) {
  const domain = root.AlgoStruct.domains.linkedqueue;
  domain.sceneCompiler = root.AlgoStruct.core.linkedJava.createLinkedJavaCompiler({
    mode: 'queue',
    structHeaderLabel: 'queue',
    preserveDrawOrder: true,
    bottomLabelOffsetY: 15,
    nodeBottomLabelFn(scene, node) {
      if (node.id === scene.firstId) {
        return scene.nodes.length > 1 && scene.firstId !== scene.lastId ? 'first' : 'first/last';
      }
      return node.id === scene.lastId ? 'last' : null;
    },
    nodeTooltipFn(scene, node, nodeMap) {
      const roles = [];
      if (node.id === scene.firstId) roles.push('first');
      if (node.id === scene.lastId) roles.push('last');
      const next = nodeMap.get(node.next);
      return `${roles.length ? `[${roles.join('/')}] ` : ''}element -> ${node.e} | next -> ${next ? next.e : 'null'}`;
    }
  });
})(globalThis);

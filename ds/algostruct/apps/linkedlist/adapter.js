(function (root) {
  const domain = root.AlgoStruct.domains.linkedlist;
  domain.sceneCompiler = root.AlgoStruct.core.linkedJava.createLinkedJavaCompiler({
    mode: 'list',
    structHeaderLabel: 'list',
    preserveDrawOrder: true,
    iteratorCrossCurrent: false,
    nodeTooltipFn(scene, node, nodeMap) {
      const next = nodeMap.get(node.next);
      return `index ${node.index} | element -> ${node.e} | next -> ${next ? next.e : 'null'}`;
    }
  });
})(globalThis);

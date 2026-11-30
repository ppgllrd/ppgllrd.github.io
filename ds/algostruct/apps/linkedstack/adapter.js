(function (root) {
  const stack = root.AlgoStruct.domains.linkedstack;
  const { createLinkedJavaCompiler, UNINITIALIZED } = root.AlgoStruct.core.linkedJava;

  function roles(scene) {
    const nodes = new Map((scene.nodes || []).map(n => [n.id, n]));
    const seen = new Set();
    let id = scene.topId;
    let bottom = null;
    while (id != null && !seen.has(id)) {
      seen.add(id);
      const node = nodes.get(id);
      if (!node) break;
      bottom = id;
      id = node.next === UNINITIALIZED ? null : node.next;
    }
    return { top: scene.topId, bottom };
  }

  function role(scene, node) {
    const { top, bottom } = roles(scene);
    if (node.id === top && node.id === bottom) return 'top-bottom';
    if (node.id === top) return 'top';
    if (node.id === bottom) return 'bottom';
    return null;
  }

  stack.sceneCompiler = createLinkedJavaCompiler({
    mode: 'stack',
    structHeaderLabel: 'stack',
    nodeBottomLabelFn: role,
    nodeTooltipFn(scene, node, nodeMap) {
      const label = role(scene, node);
      const next = nodeMap.get(node.next);
      return `${label === 'top-bottom' ? 'top & bottom' : label || 'stack node'} | element -> ${node.e} | next -> ${next ? next.e : 'null'}`;
    }
  });
})(globalThis);

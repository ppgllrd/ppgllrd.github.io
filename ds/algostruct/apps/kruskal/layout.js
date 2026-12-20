(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.kruskal = domains.kruskal || {});
  const gt = AlgoStruct.families.graphTraversal;

  function getZones(viewOpts) {
    const showPseudo = viewOpts?.showPseudocode !== false;
    if (showPseudo) {
      return {
        showPseudocode: true,
        pseudocode: { x: 16, y: 28, w: 344, h: 256 },
        pq: { x: 16, y: 316, w: 196, h: 340 },
        edge: { x: 224, y: 382, w: 136, h: 146 },
        graph: { x: 376, y: 28, w: 546, h: 496 },
        order: { x: 376, y: 558, w: 546, h: 98 },
        components: { x: 940, y: 28, w: 196, h: 628 },
        dict: { x: 1152, y: 28, w: 192, h: 628 }
      };
    }

    return {
      showPseudocode: false,
      pseudocode: null,
      pq: { x: 16, y: 28, w: 196, h: 628 },
      edge: { x: 224, y: 120, w: 136, h: 146 },
      graph: { x: 376, y: 28, w: 546, h: 496 },
      order: { x: 376, y: 558, w: 546, h: 98 },
      components: { x: 940, y: 28, w: 196, h: 628 },
      dict: { x: 1152, y: 28, w: 192, h: 628 }
    };
  }

  domain.KruskalLayout = gt.createGraphTraversalLayout(getZones);
})(globalThis);

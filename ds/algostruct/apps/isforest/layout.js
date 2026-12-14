(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.isforest = domains.isforest || {});
  const gt = AlgoStruct.families.graphTraversal;

  function getZones(viewOpts) {
    const showPseudo = viewOpts?.showPseudocode !== false;
    if (showPseudo) {
      return {
        showPseudocode: true,
        pseudocode: { x: 16, y: 28, w: 358, h: 268 },
        unprocessed: { x: 16, y: 330, w: 358, h: 158 },
        components: { x: 16, y: 522, w: 358, h: 134 },
        graph: { x: 394, y: 28, w: 500, h: 628 },
        subgraph: { x: 914, y: 28, w: 430, h: 628 }
      };
    }

    return {
      showPseudocode: false,
      pseudocode: null,
      unprocessed: { x: 16, y: 28, w: 358, h: 274 },
      components: { x: 16, y: 336, w: 358, h: 320 },
      graph: { x: 394, y: 28, w: 500, h: 628 },
      subgraph: { x: 914, y: 28, w: 430, h: 628 }
    };
  }

  domain.ForestLayout = gt.createGraphTraversalLayout(getZones);
})(globalThis);

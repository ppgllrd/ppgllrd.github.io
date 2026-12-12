(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.prim = domains.prim || {});

  const gt = AlgoStruct.families.graphTraversal;

  function getZones(viewOpts) {
    const showPseudo = viewOpts?.showPseudocode !== false;
    if (showPseudo) {
      return {
        showPseudocode: true,
        pseudocode: { x: 16, y: 28, w: 326, h: 250 },
        pq: { x: 16, y: 320, w: 190, h: 336 },
        edge: { x: 218, y: 386, w: 126, h: 124 },
        graph: { x: 362, y: 28, w: 486, h: 496 },
        order: { x: 362, y: 558, w: 486, h: 98 },
        tree: { x: 866, y: 28, w: 244, h: 628 },
        dict: { x: 1126, y: 28, w: 218, h: 628 }
      };
    }

    return {
      showPseudocode: false,
      pseudocode: null,
      pq: { x: 16, y: 28, w: 190, h: 628 },
      edge: { x: 218, y: 120, w: 126, h: 124 },
      graph: { x: 360, y: 28, w: 486, h: 496 },
      order: { x: 360, y: 562, w: 512, h: 94 },
      tree: { x: 890, y: 28, w: 234, h: 628 },
      dict: { x: 1140, y: 28, w: 204, h: 628 }
    };
  }

  domain.PrimLayout = gt.createGraphTraversalLayout(getZones);
})(window);

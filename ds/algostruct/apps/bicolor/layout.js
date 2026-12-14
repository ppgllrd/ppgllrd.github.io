(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.bicolor = domains.bicolor || {});
  const gt = AlgoStruct.families.graphTraversal;

  function getZones(viewOpts) {
    const showPseudo = viewOpts?.showPseudocode !== false;
    if (showPseudo) {
      return {
        showPseudocode: true,
        pseudocode: { x: 16, y: 28, w: 356, h: 274 },
        container: { x: 16, y: 336, w: 204, h: 320 },
        activeSlot: { x: 232, y: 404, w: 140, h: 144 },
        graph: { x: 390, y: 28, w: 622, h: 628 },
        dict: { x: 1030, y: 28, w: 314, h: 628 }
      };
    }

    return {
      showPseudocode: false,
      pseudocode: null,
      container: { x: 16, y: 28, w: 204, h: 628 },
      activeSlot: { x: 232, y: 140, w: 140, h: 144 },
      graph: { x: 390, y: 28, w: 622, h: 628 },
      dict: { x: 1030, y: 28, w: 314, h: 628 }
    };
  }

  domain.BiColorLayout = gt.createGraphTraversalLayout(getZones);
})(globalThis);

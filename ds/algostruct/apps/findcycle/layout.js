(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.findcycle = domains.findcycle || {});
  const gt = AlgoStruct.families.graphTraversal;

  function getZones(viewOpts) {
    const showPseudo = viewOpts?.showPseudocode !== false;
    if (showPseudo) {
      return {
        showPseudocode: true,
        pseudocode: { x: 16, y: 28, w: 372, h: 316 },
        container: { x: 16, y: 374, w: 212, h: 282 },
        activeSlot: { x: 240, y: 424, w: 148, h: 152 },
        graph: { x: 404, y: 28, w: 598, h: 628 },
        dict: { x: 1018, y: 28, w: 326, h: 364 },
        unprocessed: { x: 1018, y: 422, w: 326, h: 106 },
        cycle: { x: 1018, y: 556, w: 326, h: 100 }
      };
    }

    return {
      showPseudocode: false,
      pseudocode: null,
      container: { x: 16, y: 28, w: 212, h: 628 },
      activeSlot: { x: 240, y: 140, w: 148, h: 152 },
      graph: { x: 404, y: 28, w: 598, h: 628 },
      dict: { x: 1018, y: 28, w: 326, h: 364 },
      unprocessed: { x: 1018, y: 422, w: 326, h: 106 },
      cycle: { x: 1018, y: 556, w: 326, h: 100 }
    };
  }

  domain.FindCycleLayout = gt.createGraphTraversalLayout(getZones);
})(globalThis);

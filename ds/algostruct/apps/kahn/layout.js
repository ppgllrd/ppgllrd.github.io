(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.kahn = domains.kahn || {});
  const gt = AlgoStruct.families.graphTraversal;

  function getZones(viewOpts) {
    const showPseudo = viewOpts?.showPseudocode !== false;
    const graphBox = { x: 400, y: 28, w: 678, h: 454 };
    const linearBox = { x: 400, y: 516, w: 678, h: 140 };
    const dictBox = { x: 1094, y: 28, w: 250, h: 628 };

    if (showPseudo) {
      return {
        showPseudocode: true,
        pseudocode: { x: 16, y: 28, w: 368, h: 286 },
        container: { x: 16, y: 344, w: 196, h: 312 },
        current: { x: 224, y: 416, w: 160, h: 146 },
        graph: graphBox,
        linearized: linearBox,
        dict: dictBox
      };
    }

    return {
      showPseudocode: false,
      pseudocode: null,
      container: { x: 16, y: 28, w: 196, h: 628 },
      current: { x: 224, y: 140, w: 160, h: 146 },
      graph: graphBox,
      linearized: linearBox,
      dict: dictBox
    };
  }

  domain.KahnLayout = gt.createGraphTraversalLayout(getZones);
})(globalThis);

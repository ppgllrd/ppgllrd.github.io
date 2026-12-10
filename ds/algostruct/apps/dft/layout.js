(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.dft = domains.dft || {});

  const gt = AlgoStruct.families.graphTraversal;

  /**
   * Returns fixed zone rectangles for the current view mode.
   * When `showPseudocode` is false, the reclaimed top-left space expands
   * Stack (full height), Graph, Traversal, and Spanning Tree cleanly.
   */
  function getZones(viewOpts) {
    const showPseudo = viewOpts?.showPseudocode !== false;
    if (showPseudo) {
      return {
        showPseudocode: true,
        pseudocode: { x: 16, y: 28, w: 326, h: 248 },
        stack: { x: 16, y: 312, w: 170, h: 344 },
        edge: { x: 202, y: 386, w: 140, h: 118 },
        graph: { x: 364, y: 28, w: 468, h: 492 },
        traversal: { x: 364, y: 556, w: 468, h: 100 },
        tree: { x: 854, y: 28, w: 294, h: 628 },
        dict: { x: 1166, y: 28, w: 178, h: 628 }
      };
    }

    return {
      showPseudocode: false,
      pseudocode: null,
      stack: { x: 16, y: 28, w: 170, h: 628 },
      edge: { x: 202, y: 120, w: 132, h: 120 },
      graph: { x: 356, y: 28, w: 510, h: 500 },
      traversal: { x: 356, y: 562, w: 510, h: 94 },
      tree: { x: 888, y: 28, w: 278, h: 628 },
      dict: { x: 1182, y: 28, w: 162, h: 628 }
    };
  }

  domain.DftLayout = gt.createGraphTraversalLayout(getZones);
})(window);

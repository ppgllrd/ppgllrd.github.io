(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.dijkstra = domains.dijkstra || {});

  const gt = AlgoStruct.families.graphTraversal;

  /**
   * Returns fixed zone rectangles for Dijkstra's visualizer.
   * When `showPseudocode` is false, the reclaimed top-left space expands
   * Priority Queue (full height), Graph, and finalized cleanly.
   * When `showPaths` is false (default), the Spanning Tree zone is hidden and its
   * horizontal space expands Graph, finalized, and Dictionary cleanly.
   */
  function getZones(viewOpts, scene) {
    const showPseudo = viewOpts?.showPseudocode !== false;
    const showPaths =
      viewOpts?.showPaths !== undefined
        ? Boolean(viewOpts.showPaths)
        : Boolean(scene?.paths);

    if (showPseudo && showPaths) {
      return {
        showPseudocode: true,
        showPaths: true,
        pseudocode: { x: 16, y: 28, w: 326, h: 250 },
        pq: { x: 16, y: 320, w: 190, h: 336 },
        edge: { x: 218, y: 386, w: 126, h: 124 },
        graph: { x: 362, y: 28, w: 486, h: 496 },
        order: { x: 362, y: 558, w: 486, h: 98 },
        tree: { x: 866, y: 28, w: 244, h: 628 },
        dict: { x: 1126, y: 28, w: 218, h: 628 }
      };
    }

    if (showPseudo && !showPaths) {
      return {
        showPseudocode: true,
        showPaths: false,
        pseudocode: { x: 16, y: 28, w: 326, h: 250 },
        pq: { x: 16, y: 320, w: 190, h: 336 },
        edge: { x: 218, y: 386, w: 126, h: 124 },
        graph: { x: 362, y: 28, w: 486, h: 496 },
        order: { x: 362, y: 558, w: 748, h: 98 },
        tree: null,
        dict: { x: 1130, y: 28, w: 214, h: 628 }
      };
    }

    if (!showPseudo && showPaths) {
      return {
        showPseudocode: false,
        showPaths: true,
        pseudocode: null,
        pq: { x: 16, y: 28, w: 190, h: 628 },
        edge: { x: 218, y: 120, w: 126, h: 124 },
        graph: { x: 360, y: 28, w: 486, h: 496 },
        order: { x: 360, y: 562, w: 512, h: 94 },
        tree: { x: 890, y: 28, w: 234, h: 628 },
        dict: { x: 1140, y: 28, w: 204, h: 628 }
      };
    }

    return {
      showPseudocode: false,
      showPaths: false,
      pseudocode: null,
      pq: { x: 16, y: 28, w: 190, h: 628 },
      edge: { x: 218, y: 120, w: 126, h: 124 },
      graph: { x: 360, y: 28, w: 486, h: 496 },
      order: { x: 360, y: 562, w: 754, h: 94 },
      tree: null,
      dict: { x: 1134, y: 28, w: 210, h: 628 }
    };
  }

  domain.DijkstraLayout = gt.createGraphTraversalLayout(getZones);
})(window);

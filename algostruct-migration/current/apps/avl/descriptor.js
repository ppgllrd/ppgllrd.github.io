(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const avl = (domains.avl = domains.avl || {});

  avl.descriptor = {
    id: 'avl',
    shortLabel: 'AVL Tree',
    fullTitle: 'Adelson-Velskii & Landis (AVL) Tree',
    subtitle: 'Self-balancing binary search tree with live memory-structure inspection',
    drawerTitle: 'Tree Traversals',
    defaultStatus: 'Ready. Wheel or pinch to zoom, drag to pan, click a node to copy its value.',
    helpTitle: 'AVL Tree Algorithms & Controls',
    getLegendItems(viewOpts) {
      const structView = Boolean(viewOpts?.structView);
      return [
        structView
          ? { id: 'sample-struct', label: 'Val / Elem / H / L / R', swatchKind: 'avlStruct' }
          : { id: 'sample-circle', label: 'BF / Value / Height', swatchKind: 'avlCircle' },
        { id: 'balanced', label: 'Balanced Node', swatchKind: 'dot', colorKey: 'NODE_VAL_BG' },
        { id: 'visiting', label: 'Visiting', swatchKind: 'dot', colorKey: 'VISIT' },
        { id: 'check', label: 'Checking Balance', swatchKind: 'dot', colorKey: 'CHECK' },
        { id: 'new', label: 'New / Replaced', swatchKind: 'dot', colorKey: 'NEW' },
        { id: 'found', label: 'Found', swatchKind: 'dot', colorKey: 'FOUND' },
        { id: 'delete', label: 'Deleting', swatchKind: 'dot', colorKey: 'DELETE' },
        { id: 'pivot', label: 'Pivot', swatchKind: 'dot', colorKey: 'PIVOT' },
        { id: 'child', label: 'Child', swatchKind: 'dot', colorKey: 'CHILD' },
        { id: 'active-path', label: 'Active Path', swatchKind: 'line', colorKey: 'PATH_EDGE' },
        { id: 'unbalanced', label: 'Unbalanced Path', swatchKind: 'line', colorKey: 'UNBALANCED_EDGE', thick: true },
        { id: 'rot', label: 'Rotation', swatchKind: 'symbol', symbol: '↻', colorKey: 'RED' },
        { id: 'rep', label: 'Value Replacement', swatchKind: 'symbol', symbol: '→', colorKey: 'RED' },
        structView
          ? { id: 'null-ptr', label: 'Null Pointer', swatchKind: 'ptrNull' }
          : { id: 'null-link', label: 'Null Link', swatchKind: 'line', colorKey: 'PTR_BLUE' }
      ];
    },
    helpSections: [
      {
        title: 'AVL Property',
        paragraphs: [
          'An AVL tree is a self-balancing Binary Search Tree (BST) where the height difference between left and right subtrees is at most 1 for every node.',
          'Balance Factor (BF) = Height(Left) − Height(Right). Valid values are in {-1, 0, 1}.'
        ]
      },
      {
        title: 'Complexity',
        bullets: [
          { lead: 'Search:', text: 'Balanced binary search', complexity: 'O(log n)' },
          { lead: 'Insert:', text: 'BST insert + at most one single or double rotation', complexity: 'O(log n)' },
          { lead: 'Delete:', text: 'BST delete + ancestor rebalancing', complexity: 'O(log n)' }
        ]
      },
      {
        title: 'Rotations & Views',
        bullets: [
          { lead: 'Right (LL) / Left (RR):', text: 'Single rotation when child leans in the same direction.' },
          { lead: 'Left-Right (LR) / Right-Left (RL):', text: 'Double rotation for zig-zag imbalance.' },
          {
            lead: 'Implementation View:',
            text: 'Toggle Implementation to inspect memory records (value box, elem pointer, height, left/right pointers, root).'
          }
        ]
      }
    ]
  };
})(globalThis);

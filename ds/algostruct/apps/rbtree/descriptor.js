(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const rbtree = (domains.rbtree = domains.rbtree || {});

  rbtree.descriptor = {
    id: 'rbtree',
    shortLabel: 'Red-Black Tree',
    fullTitle: 'Red-Black Tree<T> · Self-Balancing Binary Search Tree',
    subtitle: 'Generic self-balancing search tree maintaining black-height and no red-red invariants via recoloring and rotations, with duplicate updates and memory struct view',
    drawerTitle: 'Tree Traversals',
    defaultStatus: 'Ready. Wheel or pinch to zoom, drag to pan, click a node to copy its value.',
    helpTitle: 'Red-Black Tree<T>',
    getLegendItems(viewOpts) {
      const structView = Boolean(viewOpts?.structView);
      return [
        { id: 'rb-black', label: 'Black Node (B)', swatchKind: 'dot', colorKey: 'RB_BLACK_BG', borderColorKey: 'RB_BLACK_BORDER' },
        { id: 'rb-red', label: 'Red Node (R)', swatchKind: 'dot', colorKey: 'RB_RED_BG' },
        { id: 'visiting', label: 'Visiting', swatchKind: 'dot', colorKey: 'VISIT' },
        { id: 'check', label: 'Violation / Recolor Check', swatchKind: 'dot', colorKey: 'CHECK' },
        { id: 'new', label: 'New / Updated', swatchKind: 'dot', colorKey: 'NEW' },
        { id: 'found', label: 'Found', swatchKind: 'dot', colorKey: 'FOUND' },
        { id: 'delete', label: 'Deleting / Double-Black', swatchKind: 'dot', colorKey: 'DELETE' },
        { id: 'pivot', label: 'Pivot', swatchKind: 'dot', colorKey: 'PIVOT' },
        { id: 'child', label: 'Child / Sibling', swatchKind: 'dot', colorKey: 'CHILD' },
        { id: 'processed', label: 'In-Order Visited', swatchKind: 'dot', colorKey: 'PROCESSED' },
        { id: 'active-path', label: 'Active Path', swatchKind: 'line', colorKey: 'PATH_EDGE' },
        { id: 'unbalanced', label: 'Violation Path', swatchKind: 'line', colorKey: 'UNBALANCED_EDGE', thick: true },
        { id: 'rot', label: 'Rotation', swatchKind: 'symbol', symbol: '↻', colorKey: 'RED' },
        { id: 'rep', label: 'Value Replacement', swatchKind: 'symbol', symbol: '→', colorKey: 'RED' },
        structView
          ? { id: 'null-ptr', label: 'Null Pointer (NIL)', swatchKind: 'ptrNull' }
          : { id: 'null-link', label: 'Null Link (NIL)', swatchKind: 'line', colorKey: 'PTR_BLUE' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'Red-Black Tree<T> is a generic self-balancing Binary Search Tree where every node is colored RED or BLACK and all null leaves (NIL sentinels) are treated as BLACK.',
          'It enforces: (1) root is BLACK, (2) no two consecutive RED nodes exist on any path, and (3) every path from a node to any descendant null leaf has the same number of BLACK nodes (black-height BH), guaranteeing height h ≤ 2·log₂(n + 1).'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Insert(x):', text: 'If x already exists, updates it in place (preserving color and structure). Otherwise inserts x as RED and restores invariants via recoloring (red uncle) and at most two rotations (LR/RL or LL/RR).', complexity: 'O(log n)' },
          { lead: 'Delete(x):', text: 'Replaces two-child nodes with their in-order successor (preserving color), then resolves any Double-Black deficiency with the 4 standard sibling recolor/rotation cases.', complexity: 'O(log n)' },
          { lead: 'Search(x) / Min() / Max():', text: 'Follows BST ordering along logarithmic height.', complexity: 'O(log n)' },
          { lead: 'In-Order() / Clear():', text: 'Emits sorted elements in ascending order with a live sequence ribbon (O(n)), or resets root = null (O(1)).', complexity: 'O(n) / O(1)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Node<T> fields:', text: 'Each node stores an element reference to T, its 1-bit color flag (R/B), and left/right child pointers (O(n) space).' },
          { lead: 'Pointer rewiring & GC (×):', text: 'Rotations restore balance purely by updating child references and color flags; unlinked nodes are reclaimed by GC.' }
        ]
      }
    ]
  };
})(globalThis);

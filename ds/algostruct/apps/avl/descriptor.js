(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const avl = (domains.avl = domains.avl || {});

  avl.descriptor = {
    id: 'avl',
    shortLabel: 'AVL Tree',
    fullTitle: 'AVL Tree<T> · Self-Balancing Binary Search Tree',
    subtitle: 'Generic self-balancing search tree enforcing balance factor ∈ {-1, 0, 1} via single and double rotations for guaranteed O(log n) operations',
    drawerTitle: 'Tree Traversals',
    defaultStatus: 'Ready. Wheel or pinch to zoom, drag to pan, click a node to copy its value.',
    helpTitle: 'AVL Tree<T>',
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
        { id: 'processed', label: 'In-Order Visited', swatchKind: 'dot', colorKey: 'PROCESSED' },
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
        title: 'Data Structure',
        paragraphs: [
          'AVL Tree<T> (Adelson-Velskii & Landis) is a generic self-balancing Binary Search Tree storing unique comparable elements of type T.',
          'At every node, the Balance Factor BF = Height(Left) − Height(Right) is kept in {-1, 0, 1}, guaranteeing tree height h = O(log n) in the worst case.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Search(x):', text: 'Follows left/right branches along logarithmic height.', complexity: 'O(log n)' },
          { lead: 'Insert(x):', text: 'Performs BST insertion, updates ancestor heights, and restores balance with at most one single (LL/RR) or double (LR/RL) rotation.', complexity: 'O(log n)' },
          { lead: 'Delete(x):', text: 'Performs BST deletion (with in-order successor replacement for two-child nodes) and rebalances ancestors back to the root.', complexity: 'O(log n)' },
          { lead: 'Min() / Max():', text: 'Follows leftmost or rightmost pointers along logarithmic height to the extreme element.', complexity: 'O(log n)' },
          { lead: 'InOrder():', text: 'Iterates Left → Node → Right to yield all elements in sorted ascending order.', complexity: 'O(n)' },
          { lead: 'Rotation Presets / Clear():', text: 'Demonstrates canonical Right (LL), Left (RR), LR, RL, and deletion rotations (O(log n)), or resets root = null (O(1)).', complexity: 'O(log n) / O(1)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Node<T> fields:', text: 'Each node stores an element reference to T, its integer subtree height, and left/right child pointers (O(n) space).' },
          { lead: 'Pointer rewiring & GC (×):', text: 'Rotations restore balance solely by updating child references and heights; unlinked nodes are reclaimed by GC.' }
        ]
      }
    ]
  };
})(globalThis);

(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const avlset = (domains.avlset = domains.avlset || {});

  avlset.descriptor = {
    id: 'avlset',
    shortLabel: 'AVL Set',
    fullTitle: 'AVLSet<T> · Self-Balancing Sorted Set',
    subtitle: 'Generic sorted set of unique elements backed by a height-balanced AVL tree with O(log n) Contains, Insert, Delete, Minimum/Maximum, and In-Order Iterator',
    drawerTitle: 'Set State & Traversals',
    defaultStatus: 'Ready. Wheel or pinch to zoom, drag to pan, click a node to copy its element.',
    helpTitle: 'AVLSet<T>',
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
        { id: 'processed', label: 'Iterator Visited', swatchKind: 'dot', colorKey: 'PROCESSED' },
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
          'AVLSet<T> is a generic SortedSet ADT storing unique comparable elements of type T inside a self-balancing AVL tree.',
          'By maintaining Balance Factor BF = Height(Left) − Height(Right) ∈ {-1, 0, 1} at every node, set membership, insertions, deletions, and extremes run in guaranteed O(log n) worst-case time.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Insert(x):', text: 'Updates the element in place if already present, or inserts x and restores AVL balance via at most one single (LL/RR) or double (LR/RL) rotation.', complexity: 'O(log n)' },
          { lead: 'Delete(x):', text: 'Removes x (using in-order successor replacement for two-child nodes) and rebalances ancestors back to the root.', complexity: 'O(log n)' },
          { lead: 'Contains(x):', text: 'Balanced binary search returning whether x ∈ set.', complexity: 'O(log n)' },
          { lead: 'Minimum() / Maximum():', text: 'Follows leftmost or rightmost pointers along logarithmic height to read extreme elements.', complexity: 'O(log n)' },
          { lead: 'Iterate():', text: 'In-order traversal (Left → Node → Right) yielding all set elements in sorted ascending order.', complexity: 'O(n)' },
          { lead: 'Empty() / Clear():', text: 'Creates a fresh empty set {} or drops root = null so all nodes become collectible.', complexity: 'O(1)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Node<T> fields:', text: 'Each node holds an element reference to T, its integer subtree height, and left/right child pointers (O(n) space).' },
          { lead: 'Pointer rewiring & GC (×):', text: 'Rotations rewire child references in place without copying elements; unlinked nodes and cleared sets are reclaimed by GC.' }
        ]
      }
    ]
  };
})(globalThis);

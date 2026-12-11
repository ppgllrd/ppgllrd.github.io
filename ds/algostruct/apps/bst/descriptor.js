(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const bst = (domains.bst = domains.bst || {});

  bst.descriptor = {
    id: 'bst',
    shortLabel: 'BST',
    fullTitle: 'Binary Search Tree (BST<T>)',
    subtitle: 'Generic ordered binary search tree with recursive search, successor deletion, min/max extremes, traversals, and memory-struct view',
    drawerTitle: 'BST Traversals',
    helpTitle: 'Binary Search Tree (BST<T>)',
    defaultStatus: 'Ready. Enter a value or click Random / Skewed O(n).',
    getLegendItems(viewOpts) {
      const items = [
        viewOpts?.structView
          ? { id: 'struct', label: 'Node Struct [elem|left|right]', swatchKind: 'bstStruct' }
          : { id: 'default', label: 'Node', swatchKind: 'bstCircle' },
        { id: 'new', label: 'Inserted / Replaced', swatchKind: 'dot', colorKey: 'NEW' },
        { id: 'visiting', label: 'Visiting', swatchKind: 'dot', colorKey: 'VISIT' },
        { id: 'found', label: 'Found', swatchKind: 'dot', colorKey: 'FOUND' },
        { id: 'delete', label: 'Deleting', swatchKind: 'dot', colorKey: 'DELETE' },
        { id: 'pivot', label: 'Successor (Pivot)', swatchKind: 'dot', colorKey: 'PIVOT' },
        { id: 'processed', label: 'In-Order Visited', swatchKind: 'dot', colorKey: 'PROCESSED' },
        { id: 'active-path', label: 'Active Path', swatchKind: 'line', colorKey: 'PATH_EDGE' },
        { id: 'rep', label: 'Value Replacement', swatchKind: 'symbol', symbol: '→', colorKey: 'RED' },
        viewOpts?.structView
          ? { id: 'null-ptr', label: 'Null Pointer', swatchKind: 'ptrNull' }
          : { id: 'null-link', label: 'Null Link', swatchKind: 'line', colorKey: 'PTR_BLUE' }
      ];
      return items;
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'Binary Search Tree (BST<T>) is a generic ordered binary tree storing unique comparable elements of type T under the BST invariant: for every node x, all elements in x.left are strictly less than x.element, and all elements in x.right are strictly greater than x.element.',
          'Because an unbalanced BST performs no rotations, height h ranges from O(log n) when balanced to O(n) when sorted insertions form a skewed chain.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Insert(x) / Search(x):', text: 'Compares x recursively down left or right branches along tree height h.', complexity: 'O(h)' },
          { lead: 'Delete(x):', text: 'Removes a leaf, bypasses a single-child node, or replaces a two-child node with its in-order successor (minimum of the right subtree).', complexity: 'O(h)' },
          { lead: 'Min() / Max():', text: 'Follows leftmost or rightmost pointers to the extreme element.', complexity: 'O(h)' },
          { lead: 'InOrder():', text: 'Visits Left → Node → Right to yield all elements in ascending order.', complexity: 'O(n)' },
          { lead: 'Random / Skewed / Clear:', text: 'Builds sample trees (O(n log n) / O(n)) or resets root = null (O(1)).', complexity: 'O(n) / O(1)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Node<T> structure:', text: 'Each node stores an element reference to T alongside left and right child pointers (null when absent; O(n) space).' },
          { lead: 'Garbage collection (×):', text: 'Unlinked nodes and cleared trees lose incoming references and are reclaimed by GC.' }
        ]
      }
    ]
  };
})(globalThis);

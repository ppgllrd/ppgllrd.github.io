(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const avlbag = (domains.avlbag = domains.avlbag || {});

  avlbag.descriptor = {
    id: 'avlbag',
    shortLabel: 'AVL Bag',
    fullTitle: 'AVLBag<T> · Self-Balancing Sorted Bag (Multiset)',
    subtitle: 'Generic ordered multiset backed by an AVL tree pairing distinct elements with occurrence counts in O(log d) time and 3-level struct view',
    drawerTitle: 'Bag Views & Traversals',
    defaultStatus: 'Ready. Wheel or pinch to zoom, drag to pan, click a node to copy its element.',
    helpTitle: 'AVLBag<T>',
    getLegendItems(viewOpts) {
      const structView = Boolean(viewOpts?.structView);
      return [
        structView
          ? { id: 'sample-struct', label: 'Node → Entry(elem*, count)', swatchKind: 'avlBagStruct' }
          : { id: 'sample-circle', label: 'BF / Elem:×Count / Height', swatchKind: 'avlBagCircle' },
        { id: 'balanced', label: 'Balanced Node', swatchKind: 'dot', colorKey: 'NODE_VAL_BG' },
        { id: 'visiting', label: 'Visiting', swatchKind: 'dot', colorKey: 'VISIT' },
        { id: 'check', label: 'Checking Balance', swatchKind: 'dot', colorKey: 'CHECK' },
        { id: 'new', label: 'New / Incremented', swatchKind: 'dot', colorKey: 'NEW' },
        { id: 'found', label: 'Found', swatchKind: 'dot', colorKey: 'FOUND' },
        { id: 'delete', label: 'Deleting / Decremented', swatchKind: 'dot', colorKey: 'DELETE' },
        { id: 'pivot', label: 'Pivot / Successor', swatchKind: 'dot', colorKey: 'PIVOT' },
        { id: 'child', label: 'Child (Rotation)', swatchKind: 'dot', colorKey: 'CHILD' },
        { id: 'active-path', label: 'Active Path', swatchKind: 'line', colorKey: 'PATH_EDGE' },
        { id: 'unbalanced', label: 'Unbalanced Path', swatchKind: 'line', colorKey: 'UNBALANCED_EDGE', thick: true },
        { id: 'rot', label: 'Rotation', swatchKind: 'symbol', symbol: '↻', colorKey: 'RED' },
        { id: 'rep', label: 'Successor Replacement', swatchKind: 'symbol', symbol: '→', colorKey: 'RED' },
        structView
          ? { id: 'null-ptr', label: 'Null Pointer', swatchKind: 'ptrNull' }
          : { id: 'null-link', label: 'Null Link', swatchKind: 'line', colorKey: 'PTR_BLUE' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'AVLBag<T> is a generic ordered multiset (bag) storing comparable elements of type T with multiplicity inside a self-balancing AVL tree.',
          'Each node represents one distinct element (d = number of distinct elements) together with its integer occurrence count >= 1, keeping Balance Factor ∈ {-1, 0, 1} so tree height is O(log d) (sample values shown are illustrative examples).'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'insert(elem):', text: 'Increments count if elem is present (no rotation needed), or inserts a new node with count = 1 and rebalances ancestors.', complexity: 'O(log d)' },
          { lead: 'delete(elem):', text: 'Decrements count when count > 1, or removes the node with successor replacement and rebalances ancestors when count reaches 0.', complexity: 'O(log d)' },
          { lead: 'occurrences(elem):', text: 'Balanced search returning the occurrence count or 0 if absent.', complexity: 'O(log d)' },
          { lead: 'minimum() / maximum():', text: 'Follows the leftmost or rightmost spine to read the extreme element.', complexity: 'O(log d)' },
          { lead: 'Clear():', text: 'Resets root = null and size = 0.', complexity: 'O(1)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: '3-level Node → Entry → Element layout:', text: 'AVL Node [elem | H | L | R] points to Entry [elemPtr | count], sharing one object and counter per distinct element (O(d) space).' },
          { lead: 'Rotations & GC (×):', text: 'LL/RR/LR/RL rotations rewire child pointers without duplicating elements; unlinked nodes and Entries are reclaimed by GC.' }
        ]
      }
    ]
  };
})(globalThis);

(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const avlbag = (domains.avlbag = domains.avlbag || {});

  avlbag.descriptor = {
    id: 'avlbag',
    shortLabel: 'AVL Bag',
    fullTitle: 'AVLBag<T> · Sorted Bag (Multiset)',
    subtitle: 'Self-balancing AVL search tree storing unique elements with integer occurrence counts and 3-level struct view',
    drawerTitle: 'Bag Views & Traversals',
    defaultStatus: 'Ready. Wheel or pinch to zoom, drag to pan, click a node to copy its element.',
    helpTitle: 'AVLBag<T>: Algorithms & Controls',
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
        title: 'AVLBag Overview',
        paragraphs: [
          'AVLBag<T> implements a SortedBag (multiset) backed by a self-balancing AVL search tree where each node stores a unique integer element and its occurrence count (count ≥ 1).',
          'Balance Factor (BF) = Height(Left) − Height(Right), maintained in {-1, 0, 1}. Inserting an existing element increments its count without changing tree shape or heights.'
        ]
      },
      {
        title: 'Time Complexity',
        bullets: [
          { lead: 'insert(elem):', text: 'Increment count if present, or insert new node (count = 1) + AVL rebalancing', complexity: 'O(log d)' },
          { lead: 'delete(elem):', text: 'Decrement count if count > 1, or remove node with successor replacement + AVL rebalancing', complexity: 'O(log d)' },
          { lead: 'occurrences(elem):', text: 'Balanced binary search returning occurrence count (or 0 if absent)', complexity: 'O(log d)' },
          { lead: 'minimum() / maximum():', text: 'Follow leftmost or rightmost spine', complexity: 'O(log d)' },
          { lead: 'elements() / multiplicities():', text: 'Inorder traversal expanding each element count times', complexity: 'O(n)' }
        ]
      },
      {
        title: 'Implementation View (3-Level Structs)',
        bullets: [
          { lead: 'Level 1 — AVL Node [elem | H | L | R]:', text: 'Purple elem pointer references the Entry struct; yellow cell holds subtree height H; cyan left/right pointers reference children.' },
          { lead: 'Level 2 — Entry [elemPtr | count]:', text: 'Top cyan pointer points left to the Element object; bottom primitive green cell holds the integer occurrence count directly inside the struct.' },
          { lead: 'Level 3 — Element Box:', text: 'Green box holding the unquoted integer element in red.' }
        ]
      },
      {
        title: 'AVL Rotations & Batch Input',
        bullets: [
          { lead: 'Right (LL) / Left (RR):', text: 'Single rotation when child leans in the same direction.' },
          { lead: 'Left-Right (LR) / Right-Left (RL):', text: 'Double rotation for zig-zag imbalance.' },
          { lead: 'Batch Insert / Delete:', text: 'Enter comma/space-separated integers (e.g. 30, 15, 30) and click insert or delete.' }
        ]
      }
    ]
  };
})(globalThis);

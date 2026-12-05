(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const avldict = (domains.avldictionary = domains.avldictionary || {});

  avldict.descriptor = {
    id: 'avldictionary',
    shortLabel: 'AVL Dictionary',
    fullTitle: 'AVLDictionary<K, V> · Sorted Dictionary',
    subtitle: 'Self-balancing AVL search tree storing ordered (key, value) entries with memory struct view',
    drawerTitle: 'Dictionary Views & Traversals',
    defaultStatus: 'Ready. Wheel or pinch to zoom, drag to pan, click a node to copy its key & value.',
    helpTitle: 'AVLDictionary<K, V>: Algorithms & Controls',
    getLegendItems(viewOpts) {
      const structView = Boolean(viewOpts?.structView);
      return [
        structView
          ? { id: 'sample-struct', label: 'Key / Value / Elem / H / L / R', swatchKind: 'avlDictStruct' }
          : { id: 'sample-circle', label: 'BF / Key:Value / Height', swatchKind: 'avlDictCircle' },
        { id: 'balanced', label: 'Balanced Node', swatchKind: 'dot', colorKey: 'NODE_VAL_BG', borderColorKey: 'NODE_VAL_STROKE' },
        { id: 'visiting', label: 'Visiting', swatchKind: 'dot', colorKey: 'VISIT' },
        { id: 'check', label: 'Checking Balance', swatchKind: 'dot', colorKey: 'CHECK', borderColorKey: 'CHECK_STROKE' },
        { id: 'new', label: 'New / Updated', swatchKind: 'dot', colorKey: 'NEW' },
        { id: 'found', label: 'Found', swatchKind: 'dot', colorKey: 'FOUND' },
        { id: 'delete', label: 'Deleting', swatchKind: 'dot', colorKey: 'DELETE' },
        { id: 'pivot', label: 'Pivot / Successor', swatchKind: 'dot', colorKey: 'PIVOT' },
        { id: 'child', label: 'Child (Rotation)', swatchKind: 'dot', colorKey: 'CHILD' },
        { id: 'active-path', label: 'Active Path', swatchKind: 'line', colorKey: 'PATH_EDGE' },
        { id: 'unbalanced', label: 'Unbalanced Path', swatchKind: 'line', colorKey: 'UNBALANCED_EDGE', thick: true },
        { id: 'rot', label: 'Rotation', swatchKind: 'symbol', symbol: '↻', colorKey: 'RED' },
        { id: 'rep', label: 'Entry Replacement', swatchKind: 'symbol', symbol: '→', colorKey: 'RED' },
        structView
          ? { id: 'null-ptr', label: 'Null Pointer', swatchKind: 'ptrNull' }
          : { id: 'null-link', label: 'Null Link', swatchKind: 'line', colorKey: 'PTR_BLUE' }
      ];
    },
    helpSections: [
      {
        title: 'AVLDictionary Overview',
        paragraphs: [
          'AVLDictionary<K, V> implements a SortedDictionary backed by a self-balancing AVL search tree storing Entry<K, V> pairs ordered by their unique integer key.',
          'Balance Factor (BF) = Height(Left) − Height(Right). Valid values are in {-1, 0, 1}. Inserting an existing key updates its mapped value in-place without changing heights.'
        ]
      },
      {
        title: 'Time Complexity',
        bullets: [
          { lead: 'insert(key, value):', text: 'BST insert/update + at most one single or double rotation', complexity: 'O(log n)' },
          { lead: 'delete(key):', text: 'BST delete with inorder successor + ancestor rebalancing', complexity: 'O(log n)' },
          { lead: 'valueOf(key) / isDefinedAt(key):', text: 'Balanced binary search by key', complexity: 'O(log n)' },
          { lead: 'minimum() / maximum():', text: 'Follow leftmost or rightmost spine', complexity: 'O(log n)' },
          { lead: 'keys() / values() / entries():', text: 'Inorder traversal over all entries', complexity: 'O(n)' }
        ]
      },
      {
        title: 'Implementation View',
        bullets: [
          { lead: 'Purple cell (elem):', text: 'Pointer referencing an external two-field Entry<K, V> object (key in green, value in amber).' },
          { lead: 'Yellow cell (height):', text: 'Height of the subtree rooted at this node.' },
          { lead: 'Cyan cells (left / right):', text: 'Child pointers (a blue dot without an arrow indicates null), together with the top root reference box.' }
        ]
      },
      {
        title: 'AVL Rotations & Batch Input',
        bullets: [
          { lead: 'Right (LL) / Left (RR):', text: 'Single rotation when child leans in the same direction.' },
          { lead: 'Left-Right (LR) / Right-Left (RL):', text: 'Double rotation for zig-zag imbalance.' },
          { lead: 'Batch Insert:', text: 'Enter comma-separated key:value pairs in the Key input (e.g. 30:sun, 10:sea, 50:sky) and click insert.' },
          { lead: 'Batch Delete:', text: 'Enter comma-separated integer keys (e.g. 10, 30) and click delete.' }
        ]
      }
    ]
  };
})(globalThis);

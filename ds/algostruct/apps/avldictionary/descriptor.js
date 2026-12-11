(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const avldict = (domains.avldictionary = domains.avldictionary || {});

  avldict.descriptor = {
    id: 'avldictionary',
    shortLabel: 'AVL Dictionary',
    fullTitle: 'AVLDictionary<K, V> · Self-Balancing Sorted Dictionary',
    subtitle: 'Generic ordered key-value dictionary backed by a height-balanced AVL tree with O(log n) lookups, rotations, and 3-level struct view',
    drawerTitle: 'Dictionary Views & Traversals',
    defaultStatus: 'Ready. Wheel or pinch to zoom, drag to pan, click a node to copy its key & value.',
    helpTitle: 'AVLDictionary<K, V>',
    getLegendItems(viewOpts) {
      const structView = Boolean(viewOpts?.structView);
      return [
        structView
          ? { id: 'sample-struct', label: 'Node → Entry(k, v)', swatchKind: 'avlDictStruct' }
          : { id: 'sample-circle', label: 'BF / Key:Value / Height', swatchKind: 'avlDictCircle' },
        { id: 'balanced', label: 'Balanced Node', swatchKind: 'dot', colorKey: 'NODE_VAL_BG' },
        { id: 'visiting', label: 'Visiting', swatchKind: 'dot', colorKey: 'VISIT' },
        { id: 'check', label: 'Checking Balance', swatchKind: 'dot', colorKey: 'CHECK' },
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
        title: 'Data Structure',
        paragraphs: [
          'AVLDictionary<K, V> is a generic ordered key-value dictionary backed by a height-balanced AVL search tree mapping unique comparable keys of type K to values of type V.',
          'Each node stores an Entry<K, V> ordered by key, maintaining Balance Factor ∈ {-1, 0, 1} so every search, insertion, and deletion runs in worst-case O(log n) time (sample keys and values shown are illustrative examples).'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'insert(key, value):', text: 'Updates the mapped value in place if key exists, or inserts a new Entry and restores AVL balance via single (LL/RR) or double (LR/RL) rotation.', complexity: 'O(log n)' },
          { lead: 'delete(key):', text: 'Deletes the node (using in-order successor replacement when it has two children) and rebalances ancestors.', complexity: 'O(log n)' },
          { lead: 'valueOf(key) / isDefinedAt(key):', text: 'Balanced binary search comparing keys from root downward.', complexity: 'O(log n)' },
          { lead: 'minimum() / maximum():', text: 'Follows the leftmost or rightmost spine to read the smallest or largest key entry.', complexity: 'O(log n)' },
          { lead: 'Clear():', text: 'Resets root = null and size = 0.', complexity: 'O(1)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: '3-level object hierarchy:', text: 'Each AVL Node [elem | H | L | R] references an Entry<K, V> [key | val] pointing to external key (K) and value (V) objects (O(n) space).' },
          { lead: 'Rotations & GC (×):', text: 'Single and double rotations rewire child pointers without reallocating Entry objects; deleted nodes and replaced Entries become eligible for GC.' }
        ]
      }
    ]
  };
})(globalThis);

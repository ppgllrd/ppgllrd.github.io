(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const treap = (domains.treap = domains.treap || {});

  treap.descriptor = {
    id: 'treap',
    shortLabel: 'Treap',
    fullTitle: 'Treap<T> · Randomized BST & Min-Heap',
    subtitle: 'Generic randomized binary search tree combining BST ordering on keys with min-heap ordering on priorities via animated rotations and memory struct view',
    drawerTitle: 'Tree Traversals',
    defaultStatus: 'Ready. Wheel or pinch to zoom, drag to pan, click a node to copy its value.',
    helpTitle: 'Treap<T> (Tree + Heap)',
    getLegendItems(viewOpts) {
      const structView = Boolean(viewOpts?.structView);
      return [
        { id: 'node', label: 'Node (BST Key)', swatchKind: 'dot', colorKey: 'NODE_VAL_BG' },
        { id: 'prio', label: 'Min-Heap Priority (p)', swatchKind: 'dot', colorKey: 'BADGE_BG', borderColorKey: 'PTR_BLUE' },
        { id: 'visiting', label: 'Visiting', swatchKind: 'dot', colorKey: 'VISIT' },
        { id: 'check', label: 'Comparing / Null Check', swatchKind: 'dot', colorKey: 'CHECK' },
        { id: 'new', label: 'New / Promoted', swatchKind: 'dot', colorKey: 'NEW' },
        { id: 'found', label: 'Found', swatchKind: 'dot', colorKey: 'FOUND' },
        { id: 'delete', label: 'Deleting (Rotate Down)', swatchKind: 'dot', colorKey: 'DELETE' },
        { id: 'pivot', label: 'Rotation Pivot', swatchKind: 'dot', colorKey: 'PIVOT' },
        { id: 'child', label: 'Child / Competitor', swatchKind: 'dot', colorKey: 'CHILD' },
        { id: 'processed', label: 'In-Order Visited', swatchKind: 'dot', colorKey: 'PROCESSED' },
        { id: 'active-path', label: 'Active Path', swatchKind: 'line', colorKey: 'PATH_EDGE' },
        { id: 'unbalanced', label: 'Heap Violation Path', swatchKind: 'line', colorKey: 'UNBALANCED_EDGE', thick: true },
        { id: 'rot', label: 'Rotation', swatchKind: 'symbol', symbol: '↻', colorKey: 'RED' },
        structView
          ? { id: 'null-ptr', label: 'Null Pointer', swatchKind: 'ptrNull' }
          : { id: 'null-link', label: 'Null Link', swatchKind: 'line', colorKey: 'PTR_BLUE' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'A Treap<T> (Tree + Heap) is a randomized Binary Search Tree where each node stores both a searchable key and a heap priority p (smaller p rises higher, enforcing a Min-Heap invariant).',
          'Maintaining BST ordering on keys and Min-Heap ordering on random priorities guarantees expected O(log n) height without any balance-factor or color metadata.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Insert(x, p?):', text: 'Inserts x as a BST leaf with priority p (auto-random if omitted), then bubbles it up with single rotations while p < parent.p. Existing keys update in place (and re-heap if a new priority is given).', complexity: 'O(log n) exp.' },
          { lead: 'Delete(x):', text: 'Locates x, then repeatedly rotates it down by promoting whichever child has the smaller priority until x becomes a leaf and is detached.', complexity: 'O(log n) exp.' },
          { lead: 'Search(x) / Min() / Max():', text: 'Follows standard BST ordering on keys along expected logarithmic height.', complexity: 'O(log n) exp.' },
          { lead: 'In-Order() / Clear():', text: 'Emits keys in sorted ascending order with a live sequence ribbon (O(n)), or resets root = null (O(1)).', complexity: 'O(n) / O(1)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Node<T> fields:', text: 'Each node stores an element reference to T, its numeric min-heap priority cell, and left/right child pointers (O(n) space).' },
          { lead: 'Pointer rewiring & GC (×):', text: 'Rotations restore heap order purely by rewiring child references while preserving BST in-order order; detached leaves are reclaimed by GC.' }
        ]
      }
    ]
  };
})(globalThis);

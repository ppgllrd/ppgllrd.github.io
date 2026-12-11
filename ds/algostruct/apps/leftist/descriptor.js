(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const leftist = (domains.leftist = domains.leftist || {});

  leftist.descriptor = {
    id: 'leftist',
    shortLabel: 'Leftist Heap',
    fullTitle: 'Weight-Biased Leftist Min-Heap<T> · Mergeable Heap',
    subtitle: 'Generic mergeable min-heap maintaining weight(left) ≥ weight(right) along the right spine for O(log n) merge and O(n) pairwise build',
    drawerTitle: 'Heap Traversals',
    defaultStatus: 'Ready. Wheel or pinch to zoom, drag to pan, hover node for weights.',
    helpTitle: 'Weight-Biased Leftist Min-Heap<T>',
    getLegendItems(viewOpts) {
      const structView = Boolean(viewOpts?.structView);
      const items = [
        structView
          ? { id: 'sample-struct', label: 'Val / Elem / W / L / R', swatchKind: 'maxiphobicStruct' }
          : { id: 'sample-circle', label: 'Value / Weight', swatchKind: 'maxiphobicCircle' },
        { id: 'tree1', label: 'Tree 1 (Main)', swatchKind: 'dot', colorKey: 'NODE_VAL_BG' },
        { id: 'tree2', label: 'Tree 2 (Merging)', swatchKind: 'dot', colorKey: 'SECONDARY_FILL' },
        { id: 'compare', label: 'Comparing / Min', swatchKind: 'dot', colorKey: 'CHECK' },
        { id: 'delete', label: 'Deleting Root', swatchKind: 'dot', colorKey: 'DELETE' },
        { id: 'right-spine', label: 'Right-Spine Merge Path', swatchKind: 'line', colorKey: 'PATH_EDGE' }
      ];

      if (!structView) {
        items.push({ id: 'empty-slot', label: 'Empty Subheap (∅, w=0)', swatchKind: 'emptySlot' });
      }

      items.push(
        { id: 'violation-weight', label: 'Heavy R / Violation Null', swatchKind: 'dot', colorKey: 'DELETE' },
        { id: 'swap-arrows', label: 'Swap Left ↔ Right', swatchKind: 'symbol', symbol: '⇄', colorKey: 'RED' },
        { id: 'queued', label: 'Outside Call / Queued', swatchKind: 'dot', colorKey: 'INACTIVE_FILL' },
        { id: 'unassigned', label: 'Unassigned Right Child', swatchKind: 'dashedLine', colorKey: 'PTR_BLUE' },
        structView
          ? { id: 'null-ptr', label: 'Null Pointer / Empty', swatchKind: 'ptrNull' }
          : { id: 'null-link', label: 'Null Link', swatchKind: 'line', colorKey: 'PTR_BLUE' }
      );

      return items;
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'Weight-Biased Leftist Min-Heap<T> (WBLT) is a generic mergeable min-priority queue for comparable elements of type T satisfying both the min-heap property and weight(left) >= weight(right) at every node.',
          'Because the heavier subtree always stays on the left, the right spine contains at most floor(log2(n + 1)) nodes, allowing two heaps to merge in logarithmic time.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Minimum():', text: 'Reads the root element directly without restructuring.', complexity: 'O(1)' },
          { lead: 'Insert(x):', text: 'Creates a single-node heap and merges it down the right spine.', complexity: 'O(log n)' },
          { lead: 'Delete Min():', text: 'Removes the root and merges its left and right subtrees.', complexity: 'O(log n)' },
          { lead: 'Merge(H1, H2):', text: 'Keeps the smaller root on top, recursively merges its right child with the other heap, updates weight, and swaps Left ↔ Right if weight(left) < weight(right).', complexity: 'O(log n)' },
          { lead: 'Build Random:', text: 'Inserts n elements sequentially via single-node merges.', complexity: 'O(n log n)' },
          { lead: 'Build Bottom-Up (Pairwise):', text: 'Enqueues single-node heaps and repeatedly merges adjacent pairs in rounds.', complexity: 'O(n)' },
          { lead: 'Clear():', text: 'Drops the root reference so nodes become collectible.', complexity: 'O(1)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Node record layout:', text: 'Each heap node stores an element reference to type T, a subtree weight counter, and left/right child pointers (O(n) space).' },
          { lead: 'Right-spine invariant & GC (×):', text: 'Top-down/single-pass weight updates keep the right spine short; deleting the root or clearing releases unreferenced nodes for GC.' }
        ]
      }
    ]
  };
})(globalThis);

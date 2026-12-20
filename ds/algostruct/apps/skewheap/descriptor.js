(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const skewheap = (domains.skewheap = domains.skewheap || {});

  skewheap.descriptor = {
    id: 'skewheap',
    shortLabel: 'Skew Heap',
    fullTitle: 'Skew Min-Heap<T> · Self-Adjusting Mergeable Heap',
    subtitle: 'Generic self-adjusting mergeable min-heap with no balance metadata that unconditionally swaps left and right children on every merge for amortized O(log n) operations',
    drawerTitle: 'Heap Traversals',
    defaultStatus: 'Ready. Wheel or pinch to zoom, drag to pan, click node to copy value.',
    helpTitle: 'Skew Min-Heap<T>',
    getLegendItems(viewOpts) {
      const structView = Boolean(viewOpts?.structView);
      const items = [
        structView
          ? { id: 'sample-struct', label: 'Node Struct [elem|left|right]', swatchKind: 'bstStruct' }
          : { id: 'sample-circle', label: 'Node (Value)', swatchKind: 'bstCircle' },
        { id: 'tree1', label: 'Tree 1 (Main)', swatchKind: 'dot', colorKey: 'NODE_VAL_BG' },
        { id: 'tree2', label: 'Tree 2 (Merging)', swatchKind: 'dot', colorKey: 'SECONDARY_FILL' },
        { id: 'compare', label: 'Comparing / Min', swatchKind: 'dot', colorKey: 'CHECK' },
        { id: 'delete', label: 'Deleting Root', swatchKind: 'dot', colorKey: 'DELETE' },
        { id: 'right-spine', label: 'Right-Spine Merge Path', swatchKind: 'line', colorKey: 'PATH_EDGE' }
      ];

      if (!structView) {
        items.push({ id: 'empty-slot', label: 'Empty Subheap (∅)', swatchKind: 'emptySlot' });
      }

      items.push(
        { id: 'swap-arrows', label: 'Unconditional Swap L ↔ R', swatchKind: 'symbol', symbol: '⇄', colorKey: 'RED' },
        { id: 'queued', label: 'Outside Call / Queued', swatchKind: 'dot', colorKey: 'INACTIVE_FILL' },
        { id: 'unassigned', label: 'Unassigned Right Child', swatchKind: 'dashedLine', colorKey: 'PTR_BLUE' },
        structView
          ? { id: 'null-ptr', label: 'Null Pointer', swatchKind: 'ptrNull' }
          : { id: 'null-link', label: 'Null Link', swatchKind: 'line', colorKey: 'PTR_BLUE' }
      );

      return items;
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'Skew Min-Heap<T> (Sleator & Tarjan) is a self-adjusting mergeable min-priority queue for comparable elements of type T that stores zero weight, rank, or height metadata.',
          'Every merge walks the right spines and unconditionally swaps the left and right children of each merged node on the way back up, achieving amortized O(log n) time per operation even though individual merges can take O(n).'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Minimum():', text: 'Reads the root element directly without modifying the heap.', complexity: 'O(1)' },
          { lead: 'Insert(x):', text: 'Creates a single-node heap and merges it with the existing root.', complexity: 'O(log n) amort.' },
          { lead: 'Delete Min():', text: 'Removes the root and merges its left and right subtrees.', complexity: 'O(log n) amort.' },
          { lead: 'Merge(H1, H2):', text: 'Keeps the smaller root on top, recursively merges its right child with the other heap, and unconditionally swaps Left ↔ Right.', complexity: 'O(log n) amort.' },
          { lead: 'Build Random:', text: 'Inserts n elements sequentially via single-node merges.', complexity: 'O(n log n)' },
          { lead: 'Build Bottom-Up (Pairwise):', text: 'Enqueues single-node heaps and repeatedly merges adjacent pairs in rounds.', complexity: 'O(n)' },
          { lead: 'Clear():', text: 'Drops the root reference so nodes become collectible.', complexity: 'O(1)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Node record layout:', text: 'Each node stores only an element reference to type T and left/right child pointers — no weight or rank field required (O(n) space).' },
          { lead: 'Garbage collection (×):', text: 'Deleting the root or clearing releases unreachable node structs for GC.' }
        ]
      }
    ]
  };
})(globalThis);

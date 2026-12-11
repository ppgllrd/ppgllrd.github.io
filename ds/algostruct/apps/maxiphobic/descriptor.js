(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const maxiphobic = (domains.maxiphobic = domains.maxiphobic || {});

  maxiphobic.descriptor = {
    id: 'maxiphobic',
    shortLabel: 'Maxiphobic Heap',
    fullTitle: 'Maxiphobic Min-Heap<T> · Okasaki Mergeable Heap',
    subtitle: 'Generic mergeable min-heap keeping the heaviest subtree unmerged on the left for O(log n) merge and O(n) bottom-up pairwise build',
    drawerTitle: 'Heap Traversals',
    defaultStatus: 'Ready. Wheel or pinch to zoom, drag to pan, hover node for weights.',
    helpTitle: 'Maxiphobic Min-Heap<T>',
    getLegendItems(viewOpts) {
      const structView = Boolean(viewOpts?.structView);
      const items = [
        structView
          ? { id: 'sample-struct', label: 'Val / Elem / W / L / R', swatchKind: 'maxiphobicStruct' }
          : { id: 'sample-circle', label: 'Value / Weight', swatchKind: 'maxiphobicCircle' },
        { id: 'tree1', label: 'Tree 1 (Main)', swatchKind: 'dot', colorKey: 'NODE_VAL_BG' },
        { id: 'tree2', label: 'Tree 2 (Merging)', swatchKind: 'dot', colorKey: 'SECONDARY_FILL' },
        { id: 'compare', label: 'Comparing / Min', swatchKind: 'dot', colorKey: 'CHECK' },
        { id: 'delete', label: 'Deleting Root', swatchKind: 'dot', colorKey: 'DELETE' }
      ];

      if (!structView) {
        items.push({ id: 'empty-slot', label: 'Empty Subheap (∅, w=0)', swatchKind: 'emptySlot' });
      }

      items.push(
        { id: 'max-weight', label: 'Max Weight (Winner)', swatchKind: 'dot', colorKey: 'DELETE' },
        { id: 'queued', label: 'Outside Call / Queued', swatchKind: 'dot', colorKey: 'INACTIVE_FILL' },
        { id: 'unassigned', label: 'Unassigned Child', swatchKind: 'dashedLine', colorKey: 'PTR_BLUE' },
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
          'Maxiphobic Min-Heap<T> (Okasaki) is a generic mergeable min-priority queue for comparable elements of type T that avoids merging into the largest of the three candidate subtrees.',
          'Each node tracks its subtree weight (node count), ensuring every recursive merge reduces weight by at least one-third and bounding merge paths to O(log n).'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Minimum():', text: 'Reads the root element directly without modifying the heap.', complexity: 'O(1)' },
          { lead: 'Insert(x):', text: 'Creates a single-node heap and merges it with the existing root.', complexity: 'O(log n)' },
          { lead: 'Delete Min():', text: 'Removes the root and merges its left and right subtrees.', complexity: 'O(log n)' },
          { lead: 'Merge(H1, H2):', text: 'Keeps the smaller root on top; places the heaviest of (H1.left, H1.right, H2) as Left child and merges the lighter two into Right.', complexity: 'O(log n)' },
          { lead: 'Build Random:', text: 'Inserts n elements sequentially via single-node merges.', complexity: 'O(n log n)' },
          { lead: 'Build Bottom-Up (Pairwise):', text: 'Enqueues single-node heaps and repeatedly merges adjacent pairs in rounds.', complexity: 'O(n)' },
          { lead: 'Clear():', text: 'Drops the root reference so nodes become collectible.', complexity: 'O(1)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Node record layout:', text: 'Each node stores an element pointer to type T, a subtree weight counter, and left/right child pointers (O(n) space).' },
          { lead: 'Garbage collection (×):', text: 'Removing the root or clearing releases unreachable node structs for GC.' }
        ]
      }
    ]
  };
})(globalThis);

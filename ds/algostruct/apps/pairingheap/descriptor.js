(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const pairingheap = (domains.pairingheap = domains.pairingheap || {});

  pairingheap.descriptor = {
    id: 'pairingheap',
    shortLabel: 'Pairing Heap',
    fullTitle: 'Pairing Min-Heap<T> · Self-Adjusting Multi-Way Heap',
    subtitle: 'Generic self-adjusting multi-way mergeable min-heap with O(1) insert and merge, two-pass pairing deleteMin, and left-child next-sibling memory struct view',
    drawerTitle: 'Heap Traversals',
    defaultStatus: 'Ready. Wheel or pinch to zoom, drag to pan, click node to copy value.',
    helpTitle: 'Pairing Min-Heap<T>',
    getLegendItems(viewOpts) {
      const structView = Boolean(viewOpts?.structView);
      const items = [
        structView
          ? { id: 'sample-struct', label: 'Node Struct [elem|child|sibling]', swatchKind: 'bstStruct' }
          : { id: 'sample-circle', label: 'Node (Value)', swatchKind: 'bstCircle' },
        { id: 'tree1', label: 'Tree 1 (Main / Pair A)', swatchKind: 'dot', colorKey: 'NODE_VAL_BG' },
        { id: 'tree2', label: 'Tree 2 (Merging / Pair B)', swatchKind: 'dot', colorKey: 'SECONDARY_FILL' },
        { id: 'compare', label: 'Comparing / Min', swatchKind: 'dot', colorKey: 'CHECK' },
        { id: 'new', label: 'Attached Child', swatchKind: 'dot', colorKey: 'NEW' },
        { id: 'delete', label: 'Deleting Root', swatchKind: 'dot', colorKey: 'DELETE' },
        { id: 'meld-edge', label: 'Active Meld Link', swatchKind: 'line', colorKey: 'PATH_EDGE' }
      ];

      if (structView) {
        items.push(
          { id: 'child-ptr', label: 'First Child Pointer', swatchKind: 'line', colorKey: 'PTR_BLUE' },
          { id: 'sib-ptr', label: 'Next Sibling Pointer', swatchKind: 'line', colorKey: 'PTR_BLUE' },
          { id: 'null-ptr', label: 'Null Pointer', swatchKind: 'ptrNull' }
        );
      } else {
        items.push(
          { id: 'empty-slot', label: 'Empty Subheap (∅)', swatchKind: 'emptySlot' },
          { id: 'queued', label: 'Queued / Waiting Heap', swatchKind: 'dot', colorKey: 'INACTIVE_FILL' }
        );
      }

      return items;
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'Pairing Min-Heap<T> (Fredman, Sedgewick, Sleator & Tarjan) is a simple, fast self-adjusting multi-way min-heap requiring no balance, rank, or weight metadata.',
          'Each merge compares the two roots and prepends the larger tree as the first child of the smaller tree. In memory, children form a singly-linked list via Left-Child / Next-Sibling pointers.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Minimum():', text: 'Reads the root element directly without modifying the heap.', complexity: 'O(1)' },
          { lead: 'Insert(x) / Merge(H1, H2):', text: 'Compares two roots and links the larger tree as the leftmost child of the smaller.', complexity: 'O(1)' },
          { lead: 'Delete Min():', text: 'Removes the root and combines its children in two passes: pairs adjacent siblings left-to-right, then merges the resulting heaps right-to-left.', complexity: 'O(log n) amort.' },
          { lead: 'Build Random:', text: 'Inserts n elements sequentially in O(1) each via root melding.', complexity: 'O(n)' },
          { lead: 'Build Bottom-Up (Pairwise):', text: 'Enqueues single-node heaps and repeatedly merges adjacent pairs in rounds.', complexity: 'O(n)' },
          { lead: 'Clear():', text: 'Drops the root reference so nodes become collectible.', complexity: 'O(1)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'LCRS Node layout:', text: 'Each node stores an element reference to T, a child pointer to its newest child, and a sibling pointer to the next child of the same parent (O(n) space).' },
          { lead: 'Garbage collection (×):', text: 'Deleting the root or clearing releases unreachable node structs for GC.' }
        ]
      }
    ]
  };
})(globalThis);

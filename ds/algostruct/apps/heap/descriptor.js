(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const heap = (domains.heap = domains.heap || {});

  heap.descriptor = {
    id: 'heap',
    shortLabel: 'Binary Heap',
    fullTitle: 'Binary Min-Heap<T> · Tree & Contiguous Array',
    subtitle: 'Generic min-priority heap over a complete binary tree mapped to a contiguous array, featuring Floyd’s O(n) bottom-up build and sift operations',
    drawerTitle: 'Heap Representations & Traversals',
    defaultStatus: 'Ready. Hover any node or array cell to inspect index mapping.',
    helpTitle: 'Binary Min-Heap<T>',
    getLegendItems() {
      return [
        { id: 'value-index', label: 'Value / Array Index', swatchKind: 'heapCircle' },
        { id: 'standard', label: 'Standard Node', swatchKind: 'dot', colorKey: 'NODE_VAL_BG' },
        { id: 'new', label: 'Insert / Move / Min', swatchKind: 'dot', colorKey: 'CHECK' },
        { id: 'comparing', label: 'Comparing', swatchKind: 'dot', colorKey: 'SECONDARY_FILL' },
        { id: 'satisfied', label: 'Order Satisfied', swatchKind: 'dot', colorKey: 'FOUND' },
        { id: 'heapified', label: 'Heapified Subtree', swatchKind: 'dot', colorKey: 'HEAP_HEAPIFIED' },
        { id: 'delete', label: 'Delete Root', swatchKind: 'dot', colorKey: 'DELETE' },
        { id: 'active-edge', label: 'Active Comparison', swatchKind: 'line', colorKey: 'PATH_EDGE' },
        { id: 'move-arrow', label: 'Move to Root', swatchKind: 'symbol', symbol: '→', colorKey: 'RED' },
        { id: 'link', label: 'Link / Null Link', swatchKind: 'line', colorKey: 'PTR_BLUE' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'Binary Min-Heap<T> is a generic priority queue for comparable elements of type T represented as a complete binary tree satisfying the min-heap invariant: every node’s key is less than or equal to its children’s keys.',
          'Because the tree is complete, the minimum element is always at the root (index 0) and nodes can be stored level-by-level inside a contiguous array without child pointers (sample values shown are illustrative examples).'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Minimum():', text: 'Reads the root element at index 0 directly without modifying the heap.', complexity: 'O(1)' },
          { lead: 'Insert(x):', text: 'Appends x at index size and sifts up while x < parent.', complexity: 'O(log n)' },
          { lead: 'Delete Min():', text: 'Moves the last element into index 0, shrinks size, and sifts down along the smaller child.', complexity: 'O(log n)' },
          { lead: 'Build Random:', text: 'Inserts n elements sequentially via repeated Insert/sift-up.', complexity: 'O(n log n)' },
          { lead: 'Build Heap (Floyd):', text: 'Heapifies bottom-up from floor(n / 2) − 1 down to index 0.', complexity: 'O(n)' },
          { lead: 'Array Mapping() / Clear():', text: 'Inspects level-order array indices (O(n)) or resets size = 0 (O(1)).', complexity: 'O(n) / O(1)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Implicit tree indexing:', text: 'For node index i: Parent = floor((i − 1) / 2), Left = 2i + 1, Right = 2i + 2—eliminating left/right pointer fields (O(n) space).' },
          { lead: 'Dynamic array backing:', text: 'Resizes contiguously when capacity grows while preserving complete-tree level order.' }
        ]
      }
    ]
  };
})(globalThis);

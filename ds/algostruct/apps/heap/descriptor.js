(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const heap = (domains.heap = domains.heap || {});

  heap.descriptor = {
    id: 'heap',
    shortLabel: 'Binary Min-Heap',
    fullTitle: 'Binary Min-Heap · Tree & Contiguous Array',
    subtitle: 'Complete binary tree with Floyd O(n) build & interactive level-to-array mapping',
    drawerTitle: 'Heap Representations & Traversals',
    defaultStatus: 'Ready. Hover any node or array cell to inspect index mapping.',
    helpTitle: 'Binary Min-Heap Algorithms & Controls',
    getLegendItems() {
      return [
        { id: 'value-index', label: 'Value / Array Index', swatchKind: 'heapCircle' },
        { id: 'standard', label: 'Standard Node', swatchKind: 'dot', color: '#B0F9B0', borderColor: '#66BB6A' },
        { id: 'new', label: 'Insert / Move / Min', swatchKind: 'dot', color: '#CE93D8', borderColor: '#8E24AA' },
        { id: 'comparing', label: 'Comparing', swatchKind: 'dot', color: '#80DEEA', borderColor: '#0097A7' },
        { id: 'satisfied', label: 'Order Satisfied', swatchKind: 'dot', color: '#00C853' },
        { id: 'heapified', label: 'Heapified Subtree', swatchKind: 'dot', color: '#FFF176', borderColor: '#FBC02D' },
        { id: 'delete', label: 'Delete Root', swatchKind: 'dot', color: '#E53935' },
        { id: 'active-edge', label: 'Active Comparison', swatchKind: 'line', color: '#FF8F00' },
        { id: 'move-arrow', label: 'Move to Root', swatchKind: 'symbol', symbol: '→', color: '#D50000' },
        { id: 'link', label: 'Link / Null Link', swatchKind: 'line', color: '#1976D2' }
      ];
    },
    helpSections: [
      {
        title: 'Properties',
        paragraphs: [
          'A complete binary tree where every node satisfies the Min-Heap property: each parent\'s key is less than or equal to its children\'s keys. The minimum is always at the root.'
        ]
      },
      {
        title: 'Operations',
        bullets: [
          { lead: 'Get Minimum:', text: 'Directly at index 0 — ', complexity: 'O(1)' },
          { lead: 'Insert:', text: 'Append at the end and bubble up (sift up) while smaller than parent — ', complexity: 'O(log n)' },
          { lead: 'Delete Min:', text: 'Remove root, move last element to index 0, and bubble down (sift down) — ', complexity: 'O(log n)' }
        ]
      },
      {
        title: 'Array Mapping',
        paragraphs: [
          'Stored contiguously level-by-level without pointers: Root at index 0, Left Child at 2*i + 1, Right Child at 2*i + 2, and Parent at floor((i - 1) / 2).'
        ]
      },
      {
        title: 'Build Algorithms',
        bullets: [
          { lead: 'Random (Sequential):', text: 'Inserts n elements one by one — ', complexity: 'O(n log n)' },
          { lead: 'Build Heap (Floyd\'s Algorithm):', text: 'Heapifies subtrees bottom-up from the last non-leaf node down to index 0 — ', complexity: 'O(n)' }
        ]
      },
      {
        title: 'Interactive Dual View',
        paragraphs: [
          'Enter comma-separated numbers (e.g. 10, 4, 15, 2, 8) for batch insertion or custom Build Heap. Hovering any tree node highlights its array cell (and vice versa) with index, parent, and child indices; clicking copies its value.'
        ]
      }
    ]
  };
})(globalThis);

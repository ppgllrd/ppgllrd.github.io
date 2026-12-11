(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const sapq = (domains.sortedarraypriorityqueue = domains.sortedarraypriorityqueue || {});

  sapq.descriptor = {
    id: 'sortedarraypriorityqueue',
    shortLabel: 'SortedArrayPriorityQueue',
    fullTitle: 'SortedArrayPriorityQueue<T> · Reverse-Sorted Priority Queue',
    subtitle: 'Generic priority queue on a reverse-sorted array for O(1) first/dequeue, binary-search ordered enqueue, and capacity doubling',
    drawerTitle: 'SortedArrayPriorityQueue State',
    defaultStatus: 'Ready. Wheel/Pinch to Zoom, Drag to Pan, Click an item to copy its value.',
    helpTitle: 'SortedArrayPriorityQueue<T>',
    getLegendItems() {
      return [
        { id: 'sapq-ptr', label: 'queue reference', swatchKind: 'colorBox', colorKey: 'HANDLE_BG' },
        { id: 'sapq-ref', label: 'elements slot / null', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'sapq-range', label: 'binary search active range', swatchKind: 'colorBox', colorKey: 'WARM_CELL_BG' },
        { id: 'sapq-val', label: 'element / size', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'sapq-idle', label: 'normal reference arrow', swatchKind: 'line', colorKey: 'PTR_BLUE' },
        { id: 'sapq-read', label: 'first() / comparison / source', swatchKind: 'line', colorKey: 'GREEN' },
        { id: 'sapq-write', label: 'modified reference / target', swatchKind: 'line', colorKey: 'RED' },
        { id: 'sapq-gc', label: 'Garbage Collected', swatchKind: 'symbol', symbol: '×', colorKey: 'RED' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'SortedArrayPriorityQueue<T> is a generic priority queue for comparable elements of type T backed by a resizable array (elements) kept in reverse (descending) priority order.',
          'Index 0 holds the last (lowest-priority) element and index size − 1 holds the first (highest-priority / minimum) element, allowing both first() and dequeue() to execute in O(1) without shifting.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Empty:', text: 'Allocates an empty priority queue with the specified initial capacity and size = 0.', complexity: 'O(1)' },
          { lead: 'Enqueue(x):', text: 'Doubles capacity if full, runs binary search over [0..size − 1] (placing equal priorities to the left of existing equal elements), shifts trailing references right, and inserts x.', complexity: 'O(n)' },
          { lead: 'First():', text: 'Returns the element referenced by elements[size − 1] without removing it.', complexity: 'O(1)' },
          { lead: 'Dequeue():', text: 'Nulls elements[size − 1] and decrements size without returning a value.', complexity: 'O(1)' },
          { lead: 'isEmpty() / Size():', text: 'Tests whether size == 0 or returns size directly.', complexity: 'O(1)' },
          { lead: 'Clear():', text: 'Nulls all active slots 0..size − 1 and sets size = 0.', complexity: 'O(n)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Binary search & capacity doubling:',
            text: 'Enqueue locates the insertion slot in O(log n) comparisons using local bounds left, mid, and right. When full, a 2× array is allocated, references are copied, and the old array is reclaimed by GC (×).'
          },
          {
            lead: 'Garbage collection (×):',
            text: 'Dequeue and clear explicitly write null into vacated array cells before decrementing size.'
          }
        ]
      }
    ]
  };
})(globalThis);

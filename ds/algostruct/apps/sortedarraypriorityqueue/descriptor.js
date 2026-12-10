(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const sapq = (domains.sortedarraypriorityqueue = domains.sortedarraypriorityqueue || {});

  sapq.descriptor = {
    id: 'sortedarraypriorityqueue',
    shortLabel: 'SortedArrayPriorityQueue',
    fullTitle: 'SortedArrayPriorityQueue · Reverse-Sorted Priority Queue',
    subtitle: 'Reverse-sorted array (descending) for O(1) dequeue, binary-search ordered enqueue & capacity doubling',
    drawerTitle: 'SortedArrayPriorityQueue State',
    defaultStatus: 'Ready. Wheel/Pinch to Zoom, Drag to Pan, Click an item to copy its value.',
    helpTitle: 'SortedArrayPriorityQueue (Reverse-Sorted Contiguous Array)',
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
        title: 'Reverse-Sorted Array Architecture',
        paragraphs: [
          'SortedArrayPriorityQueue stores elements in descending order from index 0 (last, lowest priority) to index size - 1 (first, highest priority = minimum integer).',
          'Because first is always at elements[size - 1], both first() and dequeue() operate at the active end without shifting any remaining elements.'
        ]
      },
      {
        title: 'Ordered Insertion & Duplicate Tie-Breaking',
        bullets: [
          {
            lead: 'Binary search without Finder:',
            text: 'Enqueue runs binary search directly on [0 .. size - 1] using left, mid, and right bounds to locate the insertion index in O(log n) comparisons.'
          },
          {
            lead: 'Equal elements stay behind (left):',
            text: 'When e >= elements[mid], search moves left (right = mid - 1) so newly enqueued equal priorities are placed to the left of already-present equal elements.'
          },
          {
            lead: 'Capacity doubling & GC (×):',
            text: 'When full on enqueue, elements capacity doubles and references copy cleanly; dequeue() nulls elements[size - 1] without returning a value.'
          }
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Enqueue(x):', text: 'Ensures capacity, binary searches descending order, shifts right & inserts x', complexity: 'O(n)' },
          { lead: 'First():', text: 'Returns elements[size - 1] without removing it', complexity: 'O(1)' },
          { lead: 'Dequeue():', text: 'Nulls elements[size - 1] and decrements size without returning a value', complexity: 'O(1)' },
          { lead: 'isEmpty() / Size():', text: 'Reads the size field directly', complexity: 'O(1)' },
          { lead: 'Clear():', text: 'Nulls all active slots and sets size = 0', complexity: 'O(n)' }
        ]
      }
    ]
  };
})(globalThis);

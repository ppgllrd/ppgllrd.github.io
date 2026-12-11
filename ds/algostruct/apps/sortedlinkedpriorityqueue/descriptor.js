(function (root) {
  const domain = root.AlgoStruct.domains.sortedlinkedpriorityqueue;
  domain.descriptor = {
    id: 'sortedlinkedpriorityqueue',
    shortLabel: 'SortedLinkedPriorityQueue',
    fullTitle: 'SortedLinkedPriorityQueue<T> · Sorted Linked Priority Queue',
    subtitle: 'Generic ascending linked priority queue with first and size fields, ordered previous/current enqueue, and O(1) first/dequeue',
    drawerTitle: 'SortedLinkedPriorityQueue State',
    defaultStatus: 'Ready. Wheel/Pinch to Zoom, Drag to Pan, Click node to copy Element.',
    helpTitle: 'SortedLinkedPriorityQueue<T>',
    getLegendItems() {
      return [
        { id: 'queue', label: 'queue reference', swatchKind: 'colorBox', colorKey: 'HANDLE_BG' },
        { id: 'node', label: 'node / pointer reference', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'value', label: 'element / size', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'idle', label: 'normal reference', swatchKind: 'line', colorKey: 'PTR_BLUE' },
        { id: 'read', label: 'reference read / comparison', swatchKind: 'line', colorKey: 'GREEN' },
        { id: 'write', label: 'reference write', swatchKind: 'line', colorKey: 'RED' },
        { id: 'gc', label: 'Garbage Collected', swatchKind: 'symbol', symbol: '×', colorKey: 'RED' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'SortedLinkedPriorityQueue<T> is a generic priority queue for comparable elements of type T maintained in ascending priority order inside a singly linked chain.',
          'Because the highest-priority (minimum) element is always referenced directly by queue.first, the queue object stores only first and size (no last pointer); equal elements are placed behind existing equal elements to preserve FIFO stability.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Empty():', text: 'Creates an empty priority queue with first = null and size = 0.', complexity: 'O(1)' },
          { lead: 'Enqueue(x):', text: 'Advances previous and current while current != null and current.element <= x, then links the new node before current.', complexity: 'O(n)' },
          { lead: 'First():', text: 'Returns first.element without modifying the queue.', complexity: 'O(1)' },
          { lead: 'Dequeue():', text: 'Removes the highest-priority front node by setting first = first.next and decrementing size.', complexity: 'O(1)' },
          { lead: 'Clear():', text: 'Resets first = null and size = 0.', complexity: 'O(1)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'previous / current traversal:', text: 'Local references walk the chain until locating the exact insertion boundary, updating either first (when inserted at the head) or previous.next.' },
          { lead: 'Garbage collection (×):', text: 'Nodes removed by Dequeue or Clear become unreachable and are reclaimed by GC, while temporary traversal pointers disappear on method return.' }
        ]
      }
    ]
  };
})(globalThis);

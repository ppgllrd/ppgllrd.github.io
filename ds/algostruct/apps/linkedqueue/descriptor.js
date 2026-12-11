(function (root) {
  const domain = root.AlgoStruct.domains.linkedqueue;
  domain.descriptor = {
    id: 'linkedqueue',
    shortLabel: 'LinkedQueue',
    fullTitle: 'LinkedQueue<T> · Linked FIFO Queue',
    subtitle: 'Generic linked FIFO queue maintaining first, last, and size for O(1) enqueue/dequeue/first and automatic garbage collection',
    drawerTitle: 'Queue State',
    defaultStatus: 'Ready. Wheel/Pinch to Zoom, Drag to Pan, Click node to copy Element.',
    helpTitle: 'LinkedQueue<T>',
    getLegendItems() {
      return [
        { id: 'queue', label: 'queue reference', swatchKind: 'colorBox', colorKey: 'HANDLE_BG' },
        { id: 'node', label: 'node reference', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'value', label: 'element / size', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'idle', label: 'normal reference', swatchKind: 'line', colorKey: 'PTR_BLUE' },
        { id: 'read', label: 'reference read', swatchKind: 'line', colorKey: 'GREEN' },
        { id: 'write', label: 'reference write', swatchKind: 'line', colorKey: 'RED' },
        { id: 'gc', label: 'Garbage Collected', swatchKind: 'symbol', symbol: '×', colorKey: 'RED' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'LinkedQueue<T> is a generic First-In, First-Out (FIFO) queue backed by a singly linked list. The queue object maintains first and last node references along with a size counter.',
          'Each Node<T> stores a reference to an element of type T and a next reference toward the rear of the queue.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Empty():', text: 'Initializes an empty queue with first = null, last = null, and size = 0.', complexity: 'O(1)' },
          { lead: 'Enqueue(x):', text: 'Appends a new node after last (or sets both first and last when empty) and increments size.', complexity: 'O(1)' },
          { lead: 'Dequeue():', text: 'Advances first = first.next, resets last = null if the queue becomes empty, and decrements size.', complexity: 'O(1)' },
          { lead: 'First():', text: 'Reads first.element without modifying the queue.', complexity: 'O(1)' },
          { lead: 'Clear():', text: 'Resets first = null, last = null, and size = 0.', complexity: 'O(1)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Dual endpoint pointers:', text: 'Keeping both first and last enables O(1) removals at the front and O(1) insertions at the rear.' },
          { lead: 'Garbage collection (×):', text: 'Dequeued or cleared nodes lose all incoming references and are automatically reclaimed by GC.' }
        ]
      }
    ]
  };
})(globalThis);

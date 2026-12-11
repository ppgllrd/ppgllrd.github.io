(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const arrayqueue = (domains.arrayqueue = domains.arrayqueue || {});

  arrayqueue.descriptor = {
    id: 'arrayqueue',
    shortLabel: 'ArrayQueue',
    fullTitle: 'ArrayQueue<T> · Circular Array FIFO Queue',
    subtitle: 'Generic FIFO queue on a modular circular reference array with wrap-around indexing, O(1) enqueue/dequeue, and capacity doubling',
    drawerTitle: 'ArrayQueue State',
    defaultStatus: 'Ready. Wheel/Pinch to Zoom, Drag to Pan, Click an item to copy its value.',
    helpTitle: 'ArrayQueue<T>',
    getLegendItems() {
      return [
        { id: 'aq-ptr', label: 'queue reference', swatchKind: 'colorBox', colorKey: 'HANDLE_BG' },
        { id: 'aq-ref', label: 'elements slot / null', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'aq-val', label: 'element / first / last / size', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'aq-idle', label: 'normal reference arrow', swatchKind: 'line', colorKey: 'PTR_BLUE' },
        { id: 'aq-read', label: 'first() / read inspection', swatchKind: 'line', colorKey: 'GREEN' },
        { id: 'aq-write', label: 'modified reference / target', swatchKind: 'line', colorKey: 'RED' },
        { id: 'aq-wrap', label: 'circular wrap-around link', swatchKind: 'line', colorKey: 'QUEUE_WRAP' },
        { id: 'aq-gc', label: 'Garbage Collected', swatchKind: 'symbol', symbol: '×', colorKey: 'RED' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'ArrayQueue<T> is a generic First-In, First-Out (FIFO) queue backed by a circular array (elements) of references to elements of type T.',
          'It tracks first (front index), last (rear index), and size using modular arithmetic modulo elements.length so insertions and removals never shift remaining elements.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Empty:', text: 'Allocates an empty circular array with first = 0, last = cap − 1, and size = 0.', complexity: 'O(1)' },
          { lead: 'Enqueue(x):', text: 'Doubles capacity if full, advances last = (last + 1) mod cap, stores x at elements[last], and increments size.', complexity: 'O(1) amortized' },
          { lead: 'First():', text: 'Returns the element referenced by elements[first] without modifying the queue.', complexity: 'O(1)' },
          { lead: 'Dequeue():', text: 'Nulls elements[first], advances first = (first + 1) mod cap, and decrements size.', complexity: 'O(1)' },
          { lead: 'isEmpty() / Size():', text: 'Checks whether size == 0 or returns size directly.', complexity: 'O(1)' },
          { lead: 'Clear():', text: 'Nulls all active slots and resets first = 0, last = cap − 1, and size = 0.', complexity: 'O(n)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Modular wrap-around & linearization:',
            text: 'When last passes the end of the array, it wraps back to index 0. When size == capacity on enqueue, a 2× array is allocated and references are copied in FIFO order starting from first into indices 0..size − 1.'
          },
          {
            lead: 'Garbage collection (×):',
            text: 'Dequeue and clear explicitly write null into vacated array slots so unreferenced element objects can be reclaimed.'
          }
        ]
      }
    ]
  };
})(globalThis);

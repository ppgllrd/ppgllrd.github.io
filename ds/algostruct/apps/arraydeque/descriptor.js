(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const arraydeque = (domains.arraydeque = domains.arraydeque || {});

  arraydeque.descriptor = {
    id: 'arraydeque',
    shortLabel: 'ArrayDeque',
    fullTitle: 'ArrayDeque<T> · Circular Array Double-Ended Queue',
    subtitle: 'Generic double-ended queue on a modular circular reference array with O(1) operations at both ends, wrap-around indexing, and capacity doubling',
    drawerTitle: 'ArrayDeque State',
    defaultStatus: 'Ready. Wheel/Pinch to Zoom, Drag to Pan, Click an item to copy its value.',
    helpTitle: 'ArrayDeque<T>',
    getLegendItems() {
      return [
        { id: 'ad-ptr', label: 'deque reference', swatchKind: 'colorBox', colorKey: 'HANDLE_BG' },
        { id: 'ad-ref', label: 'elements slot / null', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'ad-val', label: 'element / first / last / size', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'ad-idle', label: 'normal reference arrow', swatchKind: 'line', colorKey: 'PTR_BLUE' },
        { id: 'ad-read', label: 'first() / last() inspection', swatchKind: 'line', colorKey: 'GREEN' },
        { id: 'ad-write', label: 'modified reference / target', swatchKind: 'line', colorKey: 'RED' },
        { id: 'ad-wrap', label: 'circular wrap-around link', swatchKind: 'line', colorKey: 'QUEUE_WRAP' },
        { id: 'ad-gc', label: 'Garbage Collected', swatchKind: 'symbol', symbol: '×', colorKey: 'RED' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'ArrayDeque<T> is a generic Double-Ended Queue (Deque) backed by a circular array (elements) of references to elements of type T.',
          'It maintains first (front index), last (rear index), and size using modular arithmetic modulo elements.length so insertions and removals at either end never shift remaining elements.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Empty:', text: 'Allocates an empty circular array with first = 0, last = cap − 1, and size = 0.', complexity: 'O(1)' },
          { lead: 'Prepend(x):', text: 'Doubles capacity if full, retreats first = (first − 1 + cap) mod cap, stores x at elements[first], and increments size.', complexity: 'O(1) amortized' },
          { lead: 'Append(x):', text: 'Doubles capacity if full, advances last = (last + 1) mod cap, stores x at elements[last], and increments size.', complexity: 'O(1) amortized' },
          { lead: 'First() / Last():', text: 'Returns the element referenced by elements[first] or elements[last] without modifying the deque.', complexity: 'O(1)' },
          { lead: 'DeleteFirst() / DeleteLast():', text: 'Nulls the removed slot, updates first or last modulo capacity, and decrements size.', complexity: 'O(1)' },
          { lead: 'isEmpty() / Size():', text: 'Checks whether size == 0 or returns size directly.', complexity: 'O(1)' },
          { lead: 'Clear():', text: 'Nulls all active slots and resets first = 0, last = cap − 1, and size = 0.', complexity: 'O(n)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Modular wrap-around & linearization:',
            text: 'As elements are prepended before index 0 or appended past the end of the array, indices wrap around modulo capacity. When size == capacity on prepend or append, a 2× array is allocated and references are copied in logical first → last order into indices 0..size − 1.'
          },
          {
            lead: 'Garbage collection (×):',
            text: 'DeleteFirst, DeleteLast, and Clear explicitly write null into vacated array slots so unreferenced element objects can be reclaimed.'
          }
        ]
      }
    ]
  };
})(globalThis);

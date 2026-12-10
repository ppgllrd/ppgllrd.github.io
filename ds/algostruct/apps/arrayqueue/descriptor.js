(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const arrayqueue = (domains.arrayqueue = domains.arrayqueue || {});

  arrayqueue.descriptor = {
    id: 'arrayqueue',
    shortLabel: 'ArrayQueue',
    fullTitle: 'ArrayQueue · Circular Object Reference Queue',
    subtitle: 'FIFO queue on a modular circular array with wrap-around flow & capacity doubling',
    drawerTitle: 'ArrayQueue State',
    defaultStatus: 'Ready. Wheel/Pinch to Zoom, Drag to Pan, Click an item to copy its value.',
    helpTitle: 'ArrayQueue (FIFO Queue on Circular Array)',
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
        title: 'Circular Buffer Architecture',
        paragraphs: [
          'ArrayQueue stores FIFO elements in a circular buffer (elements) bounded by first, last, and size indices using modular arithmetic modulo elements.length.'
        ]
      },
      {
        title: 'Memory & Reallocation',
        bullets: [
          {
            lead: 'Modular wrap-around:',
            text: 'When last reaches the end of the physical array, advancing moves it to index 0 as long as size < capacity.'
          },
          {
            lead: 'Logical linearization on grow:',
            text: 'When size == capacity on enqueue, capacity doubles and references are copied in FIFO order starting from first into indices 0..size-1 of the new array.'
          },
          {
            lead: 'Garbage collection (×):',
            text: 'Dequeue and clear explicitly write null at freed array cells so unreachable objects can be reclaimed.'
          }
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Enqueue(x):', text: 'Advances last modulo capacity and stores x', complexity: 'O(1) amortized' },
          { lead: 'First():', text: 'Reads elements[first] without modifying indices', complexity: 'O(1)' },
          { lead: 'Dequeue():', text: 'Nulls elements[first], advances first, decrements size', complexity: 'O(1)' },
          { lead: 'isEmpty() / Size():', text: 'Reads the size field directly', complexity: 'O(1)' },
          { lead: 'Clear():', text: 'Nulls all active slots and resets first=0, last=cap-1, size=0', complexity: 'O(n)' }
        ]
      }
    ]
  };
})(globalThis);

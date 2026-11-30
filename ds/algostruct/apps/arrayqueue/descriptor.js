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
        { id: 'aq-ptr', label: 'queue reference', swatchKind: 'colorBox', color: '#C78CFF', borderColor: '#8D35C9' },
        { id: 'aq-ref', label: 'elements slot / null', swatchKind: 'colorBox', color: '#91F4F4', borderColor: '#1565C0' },
        { id: 'aq-val', label: 'element / first / last / size', swatchKind: 'colorBox', color: '#B6F8B6', borderColor: '#66BB6A' },
        { id: 'aq-wrap', label: 'circular wrap-around link', swatchKind: 'line', color: '#4B00D8' },
        { id: 'aq-read', label: 'first() reference inspection', swatchKind: 'dot', color: '#00B843' },
        { id: 'aq-gc', label: 'unreachable object (GC)', swatchKind: 'symbol', symbol: '×', color: '#E60000' }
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
            text: 'Dequeue and clear explicitly write null at freed array cells so unreachable integer objects can be reclaimed.'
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

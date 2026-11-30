(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const arraystack = (domains.arraystack = domains.arraystack || {});

  arraystack.descriptor = {
    id: 'arraystack',
    shortLabel: 'ArrayStack',
    fullTitle: 'ArrayStack · Contiguous LIFO Stack',
    subtitle: 'Array-backed LIFO stack with top/bottom tracking, doubling reallocation & GC clearing',
    drawerTitle: 'Stack State',
    defaultStatus: 'Ready. Wheel/Pinch to Zoom, Drag to Pan, Click item to copy value.',
    helpTitle: 'ArrayStack (Contiguous Array LIFO Stack)',
    getLegendItems() {
      return [
        { id: 'as-stack', label: 'stack reference', swatchKind: 'colorBox', color: '#C78CFF', borderColor: '#8D35C9' },
        { id: 'as-ref', label: 'elements[] reference slot', swatchKind: 'colorBox', color: '#91F4F4', borderColor: '#1565C0' },
        { id: 'as-val', label: 'object value / size', swatchKind: 'colorBox', color: '#B6F8B6', borderColor: '#66BB6A' },
        { id: 'as-idle', label: 'active reference arrow', swatchKind: 'dot', color: '#1565C0' },
        { id: 'as-read', label: 'top() read highlight', swatchKind: 'dot', color: '#00B843' },
        { id: 'as-gc', label: 'unreachable object (GC)', swatchKind: 'symbol', symbol: '×', color: '#E60000' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'ArrayStack stores elements contiguously at indices 0 through size - 1 inside an internal reference array (elements). Index 0 is the bottom of the stack and index size - 1 is the top.'
        ]
      },
      {
        title: 'Memory & Lifecycle',
        bullets: [
          {
            lead: 'Capacity doubling:',
            text: 'When size equals elements.length on push, a double-sized array is allocated and active references 0..size-1 are copied before writing the new top.'
          },
          {
            lead: 'Garbage collection on Pop / Clear (×):',
            text: 'Nulling the popped array slot drops the reference before decrementing size so obsolete objects can be collected.'
          }
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Push(x):', text: 'Stores at elements[size] and increments size (doubles when full)', complexity: 'O(1) amortized' },
          { lead: 'Top():', text: 'Reads elements[size - 1] directly', complexity: 'O(1)' },
          { lead: 'Pop():', text: 'Nulls elements[size - 1] and decrements size', complexity: 'O(1)' },
          { lead: 'isEmpty() / Size():', text: 'Reads size field directly', complexity: 'O(1)' },
          { lead: 'Clear():', text: 'Nulls all occupied slots then resets size = 0', complexity: 'O(n)' }
        ]
      }
    ]
  };
})(globalThis);

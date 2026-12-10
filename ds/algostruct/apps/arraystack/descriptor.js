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
        { id: 'as-stack', label: 'stack reference', swatchKind: 'colorBox', colorKey: 'HANDLE_BG' },
        { id: 'as-ref', label: 'elements[] reference slot', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'as-val', label: 'object value / size', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG'},
        { id: 'as-idle', label: 'normal reference arrow', swatchKind: 'line', colorKey: 'PTR_BLUE' },
        { id: 'as-read', label: 'top() / read access', swatchKind: 'line', colorKey: 'GREEN' },
        { id: 'as-write', label: 'modified reference / target', swatchKind: 'line', colorKey: 'RED' },
        { id: 'as-gc', label: 'Garbage Collected', swatchKind: 'symbol', symbol: '×', colorKey: 'RED' }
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

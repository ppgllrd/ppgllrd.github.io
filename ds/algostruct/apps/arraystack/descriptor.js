(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const arraystack = (domains.arraystack = domains.arraystack || {});

  arraystack.descriptor = {
    id: 'arraystack',
    shortLabel: 'ArrayStack',
    fullTitle: 'ArrayStack<T> · Resizable Array LIFO Stack',
    subtitle: 'Generic LIFO stack backed by a resizable array of element references with O(1) push/pop/top, capacity doubling, and GC clearing',
    drawerTitle: 'Stack State',
    defaultStatus: 'Ready. Wheel/Pinch to Zoom, Drag to Pan, Click item to copy value.',
    helpTitle: 'ArrayStack<T>',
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
          'ArrayStack<T> is a generic Last-In, First-Out (LIFO) stack backed by a resizable array (elements) of references to elements of type T and an integer size counter.',
          'Active references occupy indices 0 (bottom) through size − 1 (top); elements[size .. capacity − 1] remain null.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Empty:', text: 'Allocates an empty stack with the specified initial capacity and size = 0.', complexity: 'O(1)' },
          { lead: 'Push(x):', text: 'Doubles array capacity if full, stores the reference at elements[size], and increments size.', complexity: 'O(1) amortized' },
          { lead: 'Top():', text: 'Returns the element referenced by elements[size − 1] without modifying the stack.', complexity: 'O(1)' },
          { lead: 'Pop():', text: 'Nulls elements[size − 1] (allowing GC of unreferenced objects) and decrements size.', complexity: 'O(1)' },
          { lead: 'isEmpty() / Size():', text: 'Tests whether size == 0 or returns size directly.', complexity: 'O(1)' },
          { lead: 'Clear():', text: 'Nulls all occupied slots 0..size − 1 and resets size = 0.', complexity: 'O(n)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Capacity doubling:',
            text: 'When size == elements.length on push, a 2× array is allocated, active references 0..size − 1 are copied, stack.elements is updated, and the old array becomes eligible for GC (×).'
          },
          {
            lead: 'Garbage collection (×):',
            text: 'Pop and clear explicitly assign null to unused array slots so obsolete element objects do not remain retained.'
          }
        ]
      }
    ]
  };
})(globalThis);

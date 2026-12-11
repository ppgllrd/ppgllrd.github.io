(function (root) {
  const domain = root.AlgoStruct.domains.carraylist;
  domain.descriptor = {
    id: 'carraylist', shortLabel: 'ArrayList (C)',
    fullTitle: 'ArrayList (C) · Contiguous Dynamic Array',
    subtitle: 'C dynamic integer array storing elements contiguously with size, capacity, index shifts, and 2× heap reallocation',
    drawerTitle: 'ArrayList State', defaultStatus: 'Sample C ArrayList initialized.',
    helpTitle: 'ArrayList (C)',
    getLegendItems() {
      return [
        { id: 'struct', label: 'list structure', swatchKind: 'colorBox', colorKey: 'HANDLE_BG' },
        { id: 'active', label: 'active integer', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'unused', label: 'unused storage', swatchKind: 'colorBox', colorKey: 'WARM_CELL_BG' },
        { id: 'pointer', label: 'C pointer', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'idle', label: 'normal pointer', swatchKind: 'line', colorKey: 'PTR_BLUE' },
        { id: 'read', label: 'pointer read', swatchKind: 'line', colorKey: 'GREEN' },
        { id: 'write', label: 'pointer write / move', swatchKind: 'line', colorKey: 'RED' },
        { id: 'free', label: 'freed array', swatchKind: 'symbol', symbol: '×', colorKey: 'RED' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'A C dynamic array structure storing a pointer (p_elements) to a contiguous int array on the heap, the logical count size, and the allocated capacity.',
          'Indices 0 through size − 1 hold active int elements; indices size through capacity − 1 hold uninitialized or previously retained storage.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'New(cap):', text: 'Allocates an int array of the chosen capacity with size = 0.', complexity: 'O(1)' },
          { lead: 'Get(i) / Set(i, x):', text: 'Reads or overwrites elements[i] directly by offset.', complexity: 'O(1)' },
          { lead: 'Append(x):', text: 'Writes x at elements[size] after doubling capacity if full.', complexity: 'O(1) amortized' },
          { lead: 'Prepend(x) / Insert(i, x):', text: 'Doubles capacity if full, shifts elements[i..size − 1] right, and writes x.', complexity: 'O(n)' },
          { lead: 'Delete(i):', text: 'Shifts elements[i + 1..size − 1] left and decrements size.', complexity: 'O(n)' },
          { lead: 'Clear():', text: 'Resets size = 0 while keeping the allocated buffer and capacity intact.', complexity: 'O(1)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Contiguous primitive storage:',
            text: 'Integers are stored inline inside one contiguous heap block rather than separate heap nodes or object references.'
          },
          {
            lead: '2× heap reallocation:',
            text: 'When size == capacity on insertion, realloc/malloc allocates a double-capacity block, copies active values 0..size − 1, updates p_elements, and frees the old block (×).'
          }
        ]
      }
    ]
  };
})(globalThis);

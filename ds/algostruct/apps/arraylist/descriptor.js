(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const arraylist = (domains.arraylist = domains.arraylist || {});

  arraylist.descriptor = {
    id: 'arraylist',
    shortLabel: 'ArrayList',
    fullTitle: 'ArrayList<T> · Resizable Reference Array List',
    subtitle: 'Generic indexed list over a resizable reference array with O(1) random access, shifting insertions/deletions, capacity doubling, and Iterator',
    drawerTitle: 'ArrayList State',
    defaultStatus: 'Ready. Wheel/Pinch to Zoom, Drag to Pan, Click cell to copy value & index.',
    helpTitle: 'ArrayList<T>',
    getLegendItems() {
      return [
        { id: 'al-list', label: 'list / iterator reference', swatchKind: 'colorBox', colorKey: 'HANDLE_BG' },
        { id: 'al-ref', label: 'reference cell (elements)', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'al-val', label: 'object value / size / index', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'al-idle', label: 'idle reference arrow', swatchKind: 'line', colorKey: 'PTR_BLUE' },
        { id: 'al-read', label: 'source / read access', swatchKind: 'line', colorKey: 'GREEN' },
        { id: 'al-write', label: 'modified reference / target', swatchKind: 'line', colorKey: 'RED' },
        { id: 'al-gc', label: 'Garbage Collected', swatchKind: 'symbol', symbol: '×', colorKey: 'RED' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'ArrayList<T> is a generic indexed list backed by a resizable array (elements) of references to elements of type T together with an integer size counter.',
          'Valid elements occupy indices 0 through size − 1; unused slots from size through capacity − 1 remain null until filled.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'New(cap):', text: 'Allocates an empty list with the requested initial backing array capacity and size = 0.', complexity: 'O(1)' },
          { lead: 'Get(i) / Set(i, x):', text: 'Direct indexed access or replacement at elements[i].', complexity: 'O(1)' },
          { lead: 'Append(x):', text: 'Stores the reference at elements[size] and increments size, doubling capacity when full.', complexity: 'O(1) amortized' },
          { lead: 'Prepend(x) / Insert(i, x):', text: 'Ensures capacity, shifts trailing references right from size − 1 down to i, writes x, and increments size.', complexity: 'O(n)' },
          { lead: 'Delete(i):', text: 'Shifts trailing references left, nulls the vacated last slot, and decrements size.', complexity: 'O(n)' },
          { lead: 'Iterate():', text: 'Walks indices 0 through size − 1 with an Iterator cursor.', complexity: 'O(n)' },
          { lead: 'Clear():', text: 'Nulls all active slots 0..size − 1 and resets size = 0.', complexity: 'O(n)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Reference assignment:',
            text: 'Insertions and deletions shift object references between array cells without moving the referenced objects in heap memory.'
          },
          {
            lead: 'Capacity doubling:',
            text: 'When size reaches capacity on append, prepend, or insert, a 2× array is allocated, existing references are copied, list.elements is updated, and the old array is reclaimed by GC (×).'
          },
          {
            lead: 'Garbage collection (×):',
            text: 'Deleting an element or calling clear assigns null to unused array slots so obsolete objects become unreachable and eligible for reclamation.'
          }
        ]
      }
    ]
  };
})(globalThis);

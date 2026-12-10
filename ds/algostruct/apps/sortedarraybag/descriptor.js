(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.sortedarraybag = domains.sortedarraybag || {});

  const descriptor = {
    id: 'sortedarraybag',
    title: 'SortedArrayBag<T>',
    shortLabel: 'SortedArrayBag',
    fullTitle: 'SortedArrayBag<T> · Sorted Array Bag',
    subtitle: 'Sorted multiset over a resizable reference array to Entry[elem | count] structs, binary-search Finder, capacity doubling & GC',
    drawerTitle: 'Inspector',
    defaultStatus: 'Ready.',

    getLegendItems(_viewOpts, _theme) {
      return [
        {
          id: 'handle',
          swatchKind: 'colorBox',
          colorKey: 'HANDLE_BG',
          label: 'bag / Finder / iterator reference'
        },
        {
          id: 'elem',
          swatchKind: 'colorBox',
          colorKey: 'STRUCT_ELEM_PTR_BG',
          label: 'Array Entry Pointer (elements[i])'
        },
        {
          id: 'range',
          swatchKind: 'colorBox',
          colorKey: 'WARM_CELL_BG',
          label: 'Active Binary-Search Range [left..right]'
        },
        {
          id: 'ptr',
          swatchKind: 'colorBox',
          colorKey: 'NODE_PTR_BG',
          label: 'Pointer (elements, newEntry, elem ptr)'
        },
        {
          id: 'val',
          swatchKind: 'colorBox',
          colorKey: 'NODE_VAL_BG',
          label: 'Element / count / size / Finder / Iterator'
        },
        {
          id: 'pointer',
          swatchKind: 'line',
          colorKey: 'PTR_BLUE',
          label: 'Normal reference'
        },
        {
          id: 'read',
          swatchKind: 'line',
          colorKey: 'GREEN',
          label: 'Reference read / probe'
        },
        {
          id: 'write',
          swatchKind: 'line',
          colorKey: 'RED',
          label: 'Modified reference'
        },
        {
          id: 'delete',
          swatchKind: 'symbol',
          symbol: '×',
          colorKey: 'RED',
          label: 'Garbage Collected'
        }
      ];
    },

    helpTitle: 'SortedArrayBag<T>: Algorithms & Controls',
    helpSections: [
      {
        title: 'SortedArrayBag Overview',
        paragraphs: [
          'SortedArrayBag<T> implements a sorted multiset (bag) backed by a contiguous resizable array of pointers kept strictly in ascending order of distinct elements.',
          'Each occupied slot elements[i] references an Entry[elemPtr | count] struct: a cyan pointer to the external integer Element box and a green primitive integer cell storing its occurrence count.'
        ]
      },
      {
        title: 'Time & Space Complexity',
        bullets: [
          { lead: 'minimum() / maximum():', text: 'Direct access to elements[0] or the last occupied slot', complexity: 'O(1)' },
          { lead: 'occurrences(x):', text: 'Binary search via Finder (left, mid, right) returning count or 0', complexity: 'O(log d)' },
          { lead: 'insert(x):', text: 'Call ensureCapacity (2× reallocation if full), then binary search; increment count if present or shift references right to insert count = 1', complexity: 'O(d)' },
          { lead: 'delete(x):', text: 'Binary search; decrement count (keeping entry if count > 0) or shift trailing references left and reclaim via GC if count reaches 0', complexity: 'O(d)' },
          { lead: 'iterate():', text: 'Track index and copies remaining; return each element count times before incrementing index', complexity: 'O(size)' },
          { lead: 'clear():', text: 'Reset size = 0 and null array references so GC reclaims entries left to right', complexity: 'O(d)' },
          { lead: 'Space Complexity:', text: 'Backing array of capacity C plus one [elemPtr | count] struct and Element box per distinct value', complexity: 'O(d)' }
        ]
      },
      {
        title: 'ensureCapacity, Finder & Multi-Copy Iterator',
        bullets: [
          { lead: 'ensureCapacity before Search:', text: 'When distinct entries equal array capacity on insert, a 2× backing array is allocated, existing pointers are copied, bag.elements switches, and the old array is reclaimed by GC before running binary search.' },
          { lead: 'Binary-Search Finder (found, index):', text: 'Highlights [left..right] above the array with left, mid, and right pills and a comparison callout beneath elements[mid].' },
          { lead: 'Iterator (index, copies):', text: 'Holds the current array index and copies remaining at that index. Each next() decrements copies; index advances only when copies reaches 0.' },
          { lead: 'Batch & Selection:', text: 'Enter comma/space-separated integers for Insert or Delete. Click any array cell, Entry, or Element box to copy its value into the toolbar.' }
        ]
      }
    ]
  };

  domain.descriptor = descriptor;
})(globalThis);

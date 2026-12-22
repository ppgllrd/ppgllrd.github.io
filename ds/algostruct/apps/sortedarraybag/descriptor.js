(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.sortedarraybag = domains.sortedarraybag || {});

  const descriptor = {
    id: 'sortedarraybag',
    title: 'SortedArrayBag<T>',
    shortLabel: 'SortedArrayBag',
    fullTitle: 'SortedArrayBag<T> · Sorted Array Bag (Multiset)',
    subtitle: 'Generic ordered multiset pairing distinct elements with occurrence counts in a sorted reference array, with binary-search Finder and multi-copy Iterator',
    drawerTitle: 'Inspector',
    defaultStatus: 'Ready. Wheel or pinch to zoom, drag to pan, click an entry to select its element.',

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

    helpTitle: 'SortedArrayBag<T>',
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'SortedArrayBag<T> is a generic ordered multiset (bag) storing comparable elements of type T with multiplicity. Distinct elements are kept in strictly ascending order inside a resizable array elements[0 .. d − 1] (where d is the number of distinct values).',
          'Each active slot points to an Entry[elemPtr | count] pairing a reference to the T element with an integer occurrence count (sample values shown are illustrative examples).'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'minimum() / maximum():', text: 'Direct access to elements[0] or the last occupied distinct entry.', complexity: 'O(1)' },
          { lead: 'occurrences(x):', text: 'Binary search via Finder (left, mid, right) returning count if found or 0 otherwise.', complexity: 'O(log d)' },
          { lead: 'insert(x):', text: 'Calls ensureCapacity (2× array if full), runs binary search; increments count if present or shifts references right to insert a new Entry with count = 1.', complexity: 'O(d)' },
          { lead: 'delete(x):', text: 'Binary search via Finder; decrements count if present, or shifts trailing references left and nulls the unused slot when count reaches 0.', complexity: 'O(d)' },
          { lead: 'iterate():', text: 'Multi-copy Iterator yielding each distinct element count times in ascending order before advancing index.', complexity: 'O(size)' },
          { lead: 'clear():', text: 'Resets size = 0 and nulls active array slots so GC reclaims all entries.', complexity: 'O(d)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Entry[elemPtr | count] representation:', text: 'Duplicate elements share a single Entry and Element object, storing only one integer counter per distinct value (space O(d)).' },
          { lead: 'ensureCapacity & Binary-Search Finder:', text: 'Doubles the array before search when distinct entries reach capacity; Finder records found and the target insertion index.' },
          { lead: 'Multi-copy Iterator & GC (×):', text: 'Iterator tracks (index, copies) to emit count copies per Entry; removed Entries and replaced arrays become eligible for GC.' }
        ]
      }
    ]
  };

  domain.descriptor = descriptor;
})(globalThis);

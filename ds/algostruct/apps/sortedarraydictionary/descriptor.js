(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.sortedarraydictionary = domains.sortedarraydictionary || {});

  const descriptor = {
    id: 'sortedarraydictionary',
    title: 'SortedArrayDictionary<K, V>',
    shortLabel: 'SortedArrayDictionary',
    fullTitle: 'SortedArrayDictionary<K, V> · Sorted Array Dictionary',
    subtitle: 'Contiguous pointer array to (key, value) Entry structs with binary-search Finder, shifting & capacity doubling',
    drawerTitle: 'Inspector',
    defaultStatus: 'Ready.',

    getLegendItems(_viewOpts, _theme) {
      return [
        {
          id: 'handle',
          swatchKind: 'colorBox',
          colorKey: 'HANDLE_BG',
          label: 'dict / Finder / iterator reference'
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
          label: 'Pointer (elements, newEntry, key, val)'
        },
        {
          id: 'key',
          swatchKind: 'colorBox',
          colorKey: 'NODE_VAL_BG',
          label: 'Key / size / Finder (found, index)'
        },
        {
          id: 'val',
          swatchKind: 'colorBox',
          colorKey: 'DICT_VAL_BG',
          label: 'Value Object'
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

    helpTitle: 'SortedArrayDictionary<K, V>: Algorithms & Controls',
    helpSections: [
      {
        title: 'SortedArrayDictionary Overview',
        paragraphs: [
          'SortedArrayDictionary<K, V> implements an ordered key-value dictionary backed by a contiguous resizable array of references kept strictly in ascending order of unique integer keys.',
          'Each active slot elements[i] stores a pointer to an external Entry<K, V> struct containing two pointers: one to the integer Key box and one to the string Value box.'
        ]
      },
      {
        title: 'Time & Space Complexity',
        bullets: [
          { lead: 'minimum() / maximum():', text: 'Direct O(1) index access to elements[0] or elements[size − 1]', complexity: 'O(1)' },
          { lead: 'valueOf(key) / isDefinedAt(key):', text: 'Binary search via Finder (left, mid, right)', complexity: 'O(log n)' },
          { lead: 'insert(key, value):', text: 'O(log n) binary search; in-place value update if present, otherwise shift references right (and double capacity if full)', complexity: 'O(n)' },
          { lead: 'delete(key):', text: 'O(log n) binary search, shift trailing references left, null last slot, and reclaim Entry via GC', complexity: 'O(n)' },
          { lead: 'iterate():', text: 'Sequential index traversal from 0 to size − 1 in ascending key order', complexity: 'O(n)' },
          { lead: 'clear():', text: 'Set size = 0 and null references so GC reclaims entries left to right', complexity: 'O(n)' },
          { lead: 'Space Complexity:', text: 'Backing array of capacity C plus one Entry, Key, and Value box per entry', complexity: 'O(n)' }
        ]
      },
      {
        title: 'Binary-Search Finder & Memory Model',
        bullets: [
          { lead: 'Finder (found, index):', text: 'Maintains active interval [left..right] highlighted above the array with left, mid, and right pills and a comparison callout beneath elements[mid].' },
          { lead: 'When found = false:', text: 'index stores the exact sorted insertion position (left) where a new Entry belongs.' },
          { lead: 'newEntry & Capacity Doubling:', text: 'When size == capacity, a 2× array is allocated, existing Entry pointers are copied left to right, dict.elements is switched, and the old array is reclaimed by GC.' },
          { lead: 'Batch Insert:', text: 'Enter comma-separated key:value pairs (e.g. 5:bee, 25:owl) and click Insert. Click any array cell or Entry to copy its key and value into the toolbar.' }
        ]
      }
    ]
  };

  domain.descriptor = descriptor;
})(globalThis);

(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.sortedarraydictionary = domains.sortedarraydictionary || {});

  const descriptor = {
    id: 'sortedarraydictionary',
    title: 'SortedArrayDictionary<K, V>',
    shortLabel: 'SortedArrayDictionary',
    fullTitle: 'SortedArrayDictionary<K, V> · Sorted Array Dictionary',
    subtitle: 'Generic ordered key-value dictionary backed by a sorted array of Entry<K, V> references with binary-search Finder and capacity doubling',
    drawerTitle: 'Inspector',
    defaultStatus: 'Ready. Wheel or pinch to zoom, drag to pan, click an entry to select its key and value.',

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

    helpTitle: 'SortedArrayDictionary<K, V>',
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'SortedArrayDictionary<K, V> is a generic ordered key-value dictionary mapping unique comparable keys of type K to values of type V.',
          'It stores references in a contiguous resizable array (elements) ordered strictly by key; each active slot points to an Entry<K, V> holding references to its key and value objects (sample keys and values are illustrative examples).'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'minimum() / maximum():', text: 'Direct access to elements[0] or elements[size − 1].', complexity: 'O(1)' },
          { lead: 'valueOf(key) / isDefinedAt(key):', text: 'Binary search via Finder (left, mid, right) on Entry keys.', complexity: 'O(log n)' },
          { lead: 'insert(key, value):', text: 'Binary search via Finder; replaces value if key exists, otherwise shifts trailing Entry references right (doubling capacity if full) and writes newEntry.', complexity: 'O(n)' },
          { lead: 'delete(key):', text: 'Binary search via Finder; shifts trailing Entry references left, nulls the vacated slot, and reclaims the unlinked Entry via GC.', complexity: 'O(n)' },
          { lead: 'iterate():', text: 'Sequential index traversal from 0 to size − 1 yielding (key, value) pairs in ascending key order.', complexity: 'O(n)' },
          { lead: 'clear():', text: 'Resets size = 0 and nulls occupied array references for GC reclamation.', complexity: 'O(n)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Indirect Entry<K, V> references:', text: 'Array slots store references to Entry structs, each holding key and val pointers to external objects of types K and V.' },
          { lead: 'Finder (found, index):', text: 'Maintains active interval [left..right]; when found is false, index is the sorted insertion position.' },
          { lead: 'Capacity doubling & GC (×):', text: 'When size == capacity, a 2× array is allocated, Entry pointers are copied, dict.elements is updated, and the old array and removed Entries become eligible for GC.' }
        ]
      }
    ]
  };

  domain.descriptor = descriptor;
})(globalThis);

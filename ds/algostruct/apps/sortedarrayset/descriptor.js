(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const sortedarrayset = (domains.sortedarrayset = domains.sortedarrayset || {});

  sortedarrayset.descriptor = {
    id: 'sortedarrayset',
    shortLabel: 'SortedArraySet',
    fullTitle: 'SortedArraySet<T> · Sorted Array Set',
    subtitle: 'Generic ordered set of unique elements using a binary-search Finder, shifting updates, capacity doubling, and O(n + m) set merges',
    drawerTitle: 'SortedArraySet State',
    defaultStatus: 'Ready. Wheel/Pinch to Zoom, Drag to Pan, Click an item to copy its value.',
    helpTitle: 'SortedArraySet<T>',
    getLegendItems() {
      return [
        { id: 'sas-set', label: 'set / finder / iterator ref', swatchKind: 'colorBox', colorKey: 'HANDLE_BG' },
        { id: 'sas-ref', label: 'reference cell (elements)', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'sas-range', label: 'active binary search range', swatchKind: 'colorBox', colorKey: 'WARM_CELL_BG' },
        { id: 'sas-val', label: 'object value / size / found', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'sas-idle', label: 'normal reference arrow', swatchKind: 'line', colorKey: 'PTR_BLUE' },
        { id: 'sas-read', label: 'mid probe / source read', swatchKind: 'line', colorKey: 'GREEN' },
        { id: 'sas-write', label: 'modified reference / target', swatchKind: 'line', colorKey: 'RED' },
        { id: 'sas-gc', label: 'Garbage Collected', swatchKind: 'symbol', symbol: '×', colorKey: 'RED' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'SortedArraySet<T> is a generic ordered set storing unique comparable elements of type T in strictly ascending order inside elements[0 .. size − 1].',
          'Lookups use a binary-search Finder over the sorted array; sample values displayed in the UI are illustrative comparable elements.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Empty(cap):', text: 'Allocates an empty sorted set with the given initial array capacity.', complexity: 'O(1)' },
          { lead: 'Contains(x):', text: 'Binary search via Finder (left, mid, right) returning whether x is present.', complexity: 'O(log n)' },
          { lead: 'Minimum() / Maximum():', text: 'Returns the smallest or largest element directly from elements[0] or elements[size − 1].', complexity: 'O(1)' },
          { lead: 'Insert(x):', text: 'Binary search via Finder; if absent, ensures capacity, shifts trailing references right, and writes x at Finder.index.', complexity: 'O(n)' },
          { lead: 'Delete(x):', text: 'Binary search via Finder; if found, shifts trailing references left and nulls the unused slot.', complexity: 'O(n)' },
          { lead: 'Iterate() / Clear():', text: 'Visits or clears all references from index 0 to size − 1.', complexity: 'O(n)' },
          { lead: 'Union / Intersection / Difference:', text: 'Two-pointer linear merge across set1 and set2 producing a sorted result without duplicates.', complexity: 'O(n + m)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Binary-search Finder:',
            text: 'Tracks left, mid, and right bounds plus found/index; when found is false, index marks the exact sorted insertion slot.'
          },
          {
            lead: 'Capacity doubling & GC (×):',
            text: 'When size == capacity on insertion or merge, a 2× array is allocated and references are copied before reclaiming the old array; deletions and clear null out unused slots.'
          }
        ]
      }
    ]
  };
})(globalThis);

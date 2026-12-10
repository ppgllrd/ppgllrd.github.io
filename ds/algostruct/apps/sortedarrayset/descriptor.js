(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const sortedarrayset = (domains.sortedarrayset = domains.sortedarrayset || {});

  sortedarrayset.descriptor = {
    id: 'sortedarrayset',
    shortLabel: 'SortedArraySet',
    fullTitle: 'SortedArraySet · Sorted Reference Array & Binary Search',
    subtitle: 'Sorted unique elements with binary-search Finder, shifting inserts/deletes & two-pointer set merges',
    drawerTitle: 'SortedArraySet State',
    defaultStatus: 'Ready. Wheel/Pinch to Zoom, Drag to Pan, Click an item to copy its value.',
    helpTitle: 'SortedArraySet (Sorted Array Set & Binary Search)',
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
        title: 'Sorted Array Invariant & Binary Search',
        paragraphs: [
          'SortedArraySet stores unique comparable references in strictly ascending order inside elements[0 .. size - 1]. Lookups instantiate a binary-search Finder holding left, mid, and right bounds.'
        ]
      },
      {
        title: 'Two-Pointer Merge Algorithms',
        bullets: [
          {
            lead: 'Union / Intersection / Difference:',
            text: 'Walk set1 (elements) and set2 simultaneously with indices elem1 and elem2 in linear O(n + m) time without duplicates, doubling result capacity automatically when needed.'
          },
          {
            lead: 'Batch Insert / Delete:',
            text: 'Enter comma- or space-separated integers (e.g. 5, 12, 19) to trace each Finder lookup, reference shift, and GC update sequentially.'
          }
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Contains(x):', text: 'Binary search via Finder (left, mid, right)', complexity: 'O(log n)' },
          { lead: 'Insert(x):', text: 'Binary search + right shift of trailing references', complexity: 'O(n)' },
          { lead: 'Delete(x):', text: 'Binary search + left shift and nulling unused slot', complexity: 'O(n)' },
          { lead: 'Iterate / Clear:', text: 'Linear scan from 0 to size - 1', complexity: 'O(n)' },
          { lead: 'Union / Intersection / Difference:', text: 'Linear two-pointer sorted merge', complexity: 'O(n + m)' }
        ]
      }
    ]
  };
})(globalThis);

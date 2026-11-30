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
        { id: 'sas-set', label: 'set / finder / iterator ref', swatchKind: 'colorBox', color: '#C78CFF', borderColor: '#8D35C9' },
        { id: 'sas-ref', label: 'reference cell (elements)', swatchKind: 'colorBox', color: '#91F4F4', borderColor: '#1565C0' },
        { id: 'sas-range', label: 'active binary search range', swatchKind: 'colorBox', color: '#FFF7B3', borderColor: '#EF6C00' },
        { id: 'sas-val', label: 'object value / size / found', swatchKind: 'colorBox', color: '#B6F8B6', borderColor: '#66BB6A' },
        { id: 'sas-read', label: 'mid probe / source read', swatchKind: 'dot', color: '#00B843' },
        { id: 'sas-write', label: 'target write / GC reclaim (×)', swatchKind: 'symbol', symbol: '×', color: '#E60000' }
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

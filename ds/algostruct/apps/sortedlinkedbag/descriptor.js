(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.sortedlinkedbag = domains.sortedlinkedbag || {});

  const descriptor = {
    id: 'sortedlinkedbag',
    title: 'SortedLinkedBag<T>',
    shortLabel: 'SortedLinkedBag',
    fullTitle: 'SortedLinkedBag<T> · Sorted Linked Bag (Multiset)',
    subtitle: 'Generic ordered multiset over an ascending linked chain storing distinct elements with occurrence counts, Finder, and multi-copy Iterator',
    drawerTitle: 'Inspector',
    defaultStatus: 'Ready. Wheel or pinch to zoom, drag to pan, click a node to select its element.',

    getLegendItems(_viewOpts, _theme) {
      return [
        {
          id: 'handle',
          swatchKind: 'colorBox',
          colorKey: 'HANDLE_BG',
          label: 'bag / Finder / iterator reference'
        },
        {
          id: 'ptr',
          swatchKind: 'colorBox',
          colorKey: 'NODE_PTR_BG',
          label: 'Pointer (first, last, next, elem ptr, newNode)'
        },
        {
          id: 'elem',
          swatchKind: 'colorBox',
          colorKey: 'STRUCT_ELEM_PTR_BG',
          label: 'Node.elem Pointer (to Entry struct)'
        },
        {
          id: 'val',
          swatchKind: 'colorBox',
          colorKey: 'NODE_VAL_BG',
          label: 'Element / count / size / copies / Boolean'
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
          label: 'Reference read / traversal'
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

    helpTitle: 'SortedLinkedBag<T>',
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'SortedLinkedBag<T> is a generic ordered multiset (bag) storing comparable elements of type T with multiplicity inside a singly linked list of distinct ascending entries.',
          'The bag header maintains first, last, and size (total element count across all multiplicities); each Node references an Entry[elemPtr | count] pairing the T element with its occurrence count (sample values shown are illustrative examples).'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'minimum() / maximum():', text: 'Follows bag.first or bag.last directly to read the smallest or largest element.', complexity: 'O(1)' },
          { lead: 'occurrences(x):', text: 'Searches via Finder (stopping early when current element >= x) and returns count or 0.', complexity: 'O(n)' },
          { lead: 'insert(x):', text: 'Locates x with Finder; increments count if present or links a new Node and Entry with count = 1.', complexity: 'O(n)' },
          { lead: 'delete(x):', text: 'Locates x with Finder; decrements count if positive or unlinks the node when count reaches 0.', complexity: 'O(n)' },
          { lead: 'iterate():', text: 'Yields each distinct element count times in ascending order before advancing current.next.', complexity: 'O(n + size)' },
          { lead: 'clear():', text: 'Resets first = null, last = null, and size = 0.', complexity: 'O(1)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: '3-level Node → Entry → Element layout:', text: 'Nodes store [elem | next] pointing to Entry[elemPtr | count], sharing one object and counter per distinct element (space O(d)).' },
          { lead: 'Finder & Multi-copy Iterator:', text: 'Finder tracks (previous, current, found); Iterator tracks (current, copies) and advances current.next only when copies reaches 0.' },
          { lead: 'Garbage collection (×):', text: 'Removed nodes/entries and completed Finder or Iterator objects are reclaimed by GC once unreferenced.' }
        ]
      }
    ]
  };

  domain.descriptor = descriptor;
})(globalThis);

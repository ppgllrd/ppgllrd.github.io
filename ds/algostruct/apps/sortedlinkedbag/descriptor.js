(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const domain = (domains.sortedlinkedbag = domains.sortedlinkedbag || {});

  const descriptor = {
    id: 'sortedlinkedbag',
    title: 'SortedLinkedBag<T>',
    shortLabel: 'SortedLinkedBag',
    fullTitle: 'SortedLinkedBag<T> · Sorted Linked Bag',
    subtitle: 'Sorted multiset storing unique elements with integer occurrence counts, Finder, multi-copy Iterator & GC',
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

    helpTitle: 'SortedLinkedBag<T>: Algorithms & Controls',
    helpSections: [
      {
        title: 'SortedLinkedBag Overview',
        paragraphs: [
          'SortedLinkedBag<T> implements a sorted multiset (bag) backed by a singly linked list of distinct ascending elements, each paired with an integer occurrence counter.',
          'The header struct bag maintains first (smallest element node), last (largest element node), and size (total number of elements across all occurrences).'
        ]
      },
      {
        title: 'Time & Space Complexity',
        bullets: [
          { lead: 'minimum() / maximum():', text: 'Follow bag.first or bag.last directly to return the smallest or largest element', complexity: 'O(1)' },
          { lead: 'insert(x):', text: 'Locate x with Finder; increment count if already present, or allocate a new Node/Entry with count = 1', complexity: 'O(n)' },
          { lead: 'delete(x):', text: 'Locate x with Finder; decrement count (keeping the node if count > 0) or unlink and reclaim via GC if count reaches 0', complexity: 'O(n)' },
          { lead: 'occurrences(x):', text: 'Search with Finder (stopping early when current element ≥ x) and return count or 0', complexity: 'O(n)' },
          { lead: 'iterate():', text: 'Yield each distinct element count times in ascending order before advancing current.next', complexity: 'O(n + size)' },
          { lead: 'clear():', text: 'Reset first = null, last = null, size = 0 (GC reclaims unreachable nodes left to right)', complexity: 'O(1)' },
          { lead: 'Space Complexity:', text: 'One Node, one [elemPtr | count] struct, and one Element box per distinct value', complexity: 'O(d)' }
        ]
      },
      {
        title: '3-Level Memory Architecture',
        bullets: [
          { lead: 'Level 1 — Node [elem | next]:', text: 'Purple pointer to the inner struct and cyan next pointer to the successor node (dot without arrow = null).' },
          { lead: 'Level 2 — Entry [elemPtr | count]:', text: 'Left cyan pointer points to the external Element object; right primitive green cell displays the integer occurrence count directly inside the struct.' },
          { lead: 'Level 3 — Element Box:', text: 'Green box holding the unquoted integer element value in red.' }
        ]
      },
      {
        title: 'Finder & Multi-Copy Iterator',
        bullets: [
          { lead: 'Finder (previous, current, found):', text: 'Used by insert, delete, and occurrences. Keeps its pointers intact until method exit, then is reclaimed by GC before unlinked nodes.' },
          { lead: 'Iterator (current, copies):', text: 'Points current to the active node and tracks copies remaining to yield from that node. Each next() call returns a copy of current element and decrements copies; only when copies hits 0 does current advance to current.next.' },
          { lead: 'Batch & Selection:', text: 'Enter comma/space-separated integers for Insert or Delete (e.g. 10, 25, 10). Click any node or box to copy its element into the toolbar.' }
        ]
      }
    ]
  };

  domain.descriptor = descriptor;
})(globalThis);

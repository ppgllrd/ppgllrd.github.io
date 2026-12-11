(function (root) {
  const domain = root.AlgoStruct.domains.sortedlinkedset;
  domain.descriptor = {
    id: 'sortedlinkedset',
    shortLabel: 'SortedLinkedSet',
    fullTitle: 'SortedLinkedSet<T> · Sorted Linked Set',
    subtitle: 'Generic ordered set of unique elements in an ascending linked chain with Finder search, Iterator, and O(n + m) set operations',
    drawerTitle: 'Set State',
    defaultStatus: 'Sample SortedLinkedSet initialized. Select an operation or enter a value.',
    helpTitle: 'SortedLinkedSet<T>',
    getLegendItems() {
      return [
        { id: 'set', label: 'set / Finder reference', swatchKind: 'colorBox', colorKey: 'HANDLE_BG' },
        { id: 'reference', label: 'reference field', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'value', label: 'element / size', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'idle', label: 'normal reference', swatchKind: 'line', colorKey: 'PTR_BLUE' },
        { id: 'read', label: 'reference read', swatchKind: 'line', colorKey: 'GREEN' },
        { id: 'write', label: 'reference write', swatchKind: 'line', colorKey: 'RED' },
        { id: 'gc', label: 'Garbage Collected', swatchKind: 'symbol', symbol: '×', colorKey: 'RED' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'SortedLinkedSet<T> is a generic ordered set storing unique comparable elements of type T in strictly ascending order along a singly linked chain.',
          'The set object stores first and size; searches use a Finder tracking previous, current, and found while scanning nodes.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Empty():', text: 'Creates an empty sorted set with first = null and size = 0.', complexity: 'O(1)' },
          { lead: 'Contains(x):', text: 'Scans the sorted chain with Finder until finding x or passing its position.', complexity: 'O(n)' },
          { lead: 'Minimum():', text: 'Reads the smallest element directly from set.first.', complexity: 'O(1)' },
          { lead: 'Maximum():', text: 'Traverses from first until current.next == null to read the largest element.', complexity: 'O(n)' },
          { lead: 'Insert(x):', text: 'Runs Finder; if absent, links a new node between previous and current and increments size.', complexity: 'O(n)' },
          { lead: 'Delete(x):', text: 'Runs Finder; if found, bypasses current via first or previous.next and decrements size.', complexity: 'O(n)' },
          { lead: 'Iterate():', text: 'Traverses the chain from first to null using an Iterator.', complexity: 'O(n)' },
          { lead: 'Union / Intersection / Difference:', text: 'Single-pass two-pointer merge over two sorted chains.', complexity: 'O(n + m)' },
          { lead: 'Clear():', text: 'Sets first = null and size = 0 so all nodes become collectible.', complexity: 'O(1)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Finder (previous, current, found):', text: 'Encapsulates ordered chain search so Insert, Delete, and Contains reuse the same pointer logic.' },
          { lead: 'Garbage collection (×):', text: 'Unlinked nodes and finished Finder/Iterator objects lose their references and are reclaimed by GC.' }
        ]
      }
    ]
  };
})(globalThis);

(function (root) {
  const domain = root.AlgoStruct.domains.sortedlinkedset;
  domain.descriptor = {
    id: 'sortedlinkedset',
    shortLabel: 'SortedLinkedSet',
    fullTitle: 'SortedLinkedSet · Sorted Linked Set',
    subtitle: 'Sorted unique elements, Finder, iterator and linked-set merges',
    drawerTitle: 'Set State',
    defaultStatus: 'Sample SortedLinkedSet initialized. Select an operation or enter a value.',
    helpTitle: 'SortedLinkedSet',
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
      { title: 'Data Structure', paragraphs: [
        'SortedLinkedSet maintains unique elements in ascending order in a singly linked chain. Finder tracks previous and current references while locating a value.'
      ] },
      { title: 'Operations & Complexity', bullets: [
        { lead: 'Insert / Delete / Contains:', text: 'Find the element or insertion position.', complexity: 'O(n)' },
        { lead: 'Iterate:', text: 'Traverse the chain using SortedLinkedSetIterator.', complexity: 'O(n)' },
        { lead: 'Union / Intersection / Difference:', text: 'Merge the sorted sets into a new result.', complexity: 'O(n + m)' },
        { lead: 'Clear:', text: 'Drop the first reference; unreachable nodes can be reclaimed.', complexity: 'O(1)' }
      ] }
    ]
  };
})(globalThis);

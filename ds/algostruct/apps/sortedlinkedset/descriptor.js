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
        { id: 'set', label: 'set / Finder reference', swatchKind: 'colorBox', color: '#c78cff', borderColor: '#8d35c9' },
        { id: 'reference', label: 'reference field', swatchKind: 'colorBox', color: '#91f4f4', borderColor: '#1565c0' },
        { id: 'value', label: 'element / size', swatchKind: 'colorBox', color: '#b6f8b6', borderColor: '#66bb6a' },
        { id: 'read', label: 'reference read', swatchKind: 'dot', color: '#00b843' },
        { id: 'write', label: 'reference write / garbage collection', swatchKind: 'dot', color: '#e60000' }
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

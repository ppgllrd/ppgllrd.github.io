(function (root) {
  const domain = root.AlgoStruct.domains.separatechaining;
  domain.descriptor = {
    id: 'separatechaining', shortLabel: 'Separate Chaining',
    fullTitle: 'Hash Table · Separate Chaining',
    subtitle: 'Hash table with linked collision chains, Finder and rehashing',
    drawerTitle: 'Buckets', defaultStatus: 'Ready.',
    helpTitle: 'Separate Chaining Hash Table',
    getLegendItems() {
      return [
        { id: 'bucket', label: 'Bucket / next reference', swatchKind: 'colorBox', color: '#91F4F4' },
        { id: 'key', label: 'Stored key', swatchKind: 'colorBox', color: '#b0f9b0' },
        { id: 'compare', label: 'Comparing', swatchKind: 'dot', color: '#cc99ff' },
        { id: 'hit', label: 'Found / inserted', swatchKind: 'dot', color: '#00e676' },
        { id: 'miss', label: 'Miss', swatchKind: 'dot', color: '#d32f2f' },
        { id: 'fly', label: 'Rehashing node', swatchKind: 'dot', color: '#ffd700' }
      ];
    },
    helpSections: [
      { title: 'Separate Chaining', paragraphs: ['Each bucket points to a linked list of keys that share the same hash index.'] },
      { title: 'Operations', bullets: [
        { lead: 'Insert / Delete / Search:', text: 'Compute the hash and traverse the selected chain.', complexity: 'O(chain length)' },
        { lead: 'Rehash:', text: 'When load factor exceeds the maximum, redistribute keys into a larger prime table.', complexity: 'O(n)' }
      ] }
    ]
  };
})(globalThis);

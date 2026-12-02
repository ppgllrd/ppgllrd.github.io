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
        { id: 'bucket', label: 'Bucket / next reference', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'key', label: 'Stored key', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'compare', label: 'Comparing', swatchKind: 'dot', colorKey: 'CHECK' },
        { id: 'hit', label: 'Found / inserted', swatchKind: 'dot', colorKey: 'FOUND' },
        { id: 'miss', label: 'Miss', swatchKind: 'dot', colorKey: 'DELETE' },
        { id: 'fly', label: 'Rehashing node', swatchKind: 'dot', colorKey: 'FLY_BG' }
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

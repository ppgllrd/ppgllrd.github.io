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
        { id: 'compare', label: 'Comparing', swatchKind: 'colorBox', colorKey: 'CHECK' },
        { id: 'hit', label: 'Found / inserted', swatchKind: 'colorBox', colorKey: 'FOUND' },
        { id: 'miss', label: 'Miss', swatchKind: 'colorBox', colorKey: 'DELETE' },
        { id: 'fly', label: 'Rehashing node', swatchKind: 'colorBox', colorKey: 'FLY_BG' },
        { id: 'pointer', label: 'Bucket / next / current pointer', swatchKind: 'line', colorKey: 'PTR_BLUE' },
        { id: 'handle', label: 'Struct / Iterator handle', swatchKind: 'line', colorKey: 'HANDLE_ARROW' },
        { id: 'target', label: 'Target / scanned bucket', swatchKind: 'line', colorKey: 'VISIT' },
        { id: 'gc', label: 'Garbage collected', swatchKind: 'symbol', symbol: '×', colorKey: 'RED' }
      ];
    },
    helpSections: [
      { title: 'Separate Chaining', paragraphs: ['Each bucket points to a linked list of keys that share the same hash index.'] },
      { title: 'Operations', bullets: [
        { lead: 'Insert / Delete / Search:', text: 'Compute the hash and traverse the selected chain.', complexity: 'O(chain length)' },
        { lead: 'Iterate:', text: 'Maintains a single current pointer to the next node to yield (or null when hasNext() is false), advancing along current.next and skipping empty buckets.', complexity: 'O(capacity + n)' },
        { lead: 'Rehash:', text: 'When load factor exceeds the maximum, redistribute keys into a larger prime table.', complexity: 'O(n)' }
      ] }
    ]
  };
})(globalThis);

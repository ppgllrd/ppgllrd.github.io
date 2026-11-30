(function (root) {
  const domain = root.AlgoStruct.domains.carraylist;
  domain.descriptor = {
    id: 'carraylist', shortLabel: 'ArrayList (C)',
    fullTitle: 'ArrayList (C) · Contiguous Integer Array',
    subtitle: 'C array storage with size, capacity and reallocation',
    drawerTitle: 'ArrayList State', defaultStatus: 'Sample C ArrayList initialized.',
    helpTitle: 'ArrayList (C)',
    getLegendItems() {
      return [
        { id: 'struct', label: 'list structure', swatchKind: 'colorBox', color: '#c78cff' },
        { id: 'active', label: 'active integer', swatchKind: 'colorBox', color: '#b6f8b6' },
        { id: 'unused', label: 'unused storage', swatchKind: 'colorBox', color: '#fff7b3' },
        { id: 'pointer', label: 'C pointer', swatchKind: 'colorBox', color: '#91f4f4' },
        { id: 'write', label: 'write / move', swatchKind: 'dot', color: '#e60000' }
      ];
    },
    helpSections: [
      { title: 'Data Structure', paragraphs: ['A C structure stores a pointer to a contiguous integer array, its size and its capacity.'] },
      { title: 'Operations', bullets: [
        { lead: 'Get / Set:', text: 'Access an element directly.', complexity: 'O(1)' },
        { lead: 'Insert / Delete:', text: 'Shift elements; insertion may reallocate.', complexity: 'O(n)' },
        { lead: 'Clear:', text: 'Reset size while retaining storage.', complexity: 'O(1)' }
      ] }
    ]
  };
})(globalThis);

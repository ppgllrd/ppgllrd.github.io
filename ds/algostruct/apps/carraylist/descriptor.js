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
        { id: 'struct', label: 'list structure', swatchKind: 'colorBox', colorKey: 'HANDLE_BG' },
        { id: 'active', label: 'active integer', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'unused', label: 'unused storage', swatchKind: 'colorBox', colorKey: 'WARM_CELL_BG' },
        { id: 'pointer', label: 'C pointer', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'idle', label: 'normal pointer', swatchKind: 'line', colorKey: 'PTR_BLUE' },
        { id: 'read', label: 'pointer read', swatchKind: 'line', colorKey: 'GREEN' },
        { id: 'write', label: 'pointer write / move', swatchKind: 'line', colorKey: 'RED' },
        { id: 'free', label: 'freed array', swatchKind: 'symbol', symbol: '×', colorKey: 'RED' }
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

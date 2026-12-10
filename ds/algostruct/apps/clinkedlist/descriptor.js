(function (root) {
  const domain = root.AlgoStruct.domains.clinkedlist;
  domain.descriptor = {
    id: 'clinkedlist', shortLabel: 'LinkedList (C)',
    fullTitle: 'LinkedList (C) · Linked List and Pointers',
    subtitle: 'C linked-list structure with first, last and size fields',
    drawerTitle: 'List State', defaultStatus: 'Sample C LinkedList initialized.',
    helpTitle: 'LinkedList (C)',
    getLegendItems() {
      return [
        { id: 'struct', label: 'list structure', swatchKind: 'colorBox', colorKey: 'HANDLE_BG' },
        { id: 'value', label: 'element / size', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'pointer', label: 'C pointer', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'idle', label: 'normal pointer', swatchKind: 'line', colorKey: 'PTR_BLUE' },
        { id: 'read', label: 'pointer read', swatchKind: 'line', colorKey: 'GREEN' },
        { id: 'write', label: 'pointer write', swatchKind: 'line', colorKey: 'RED' },
        { id: 'free', label: 'freed node', swatchKind: 'symbol', symbol: '×', colorKey: 'RED' }
      ];
    },
    helpSections: [
      { title: 'Data Structure', paragraphs: ['A C list structure stores p_first, p_last and size; nodes contain an element and p_next.'] },
      { title: 'Operations', bullets: [
        { lead: 'Append / Prepend:', text: 'Insert at either end.', complexity: 'O(1)' },
        { lead: 'Insert / Get / Set / Delete / Clear:', text: 'Traverse or free nodes.', complexity: 'O(n)' }
      ] }
    ]
  };
})(globalThis);

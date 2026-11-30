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
        { id: 'struct', label: 'list structure', swatchKind: 'colorBox', color: '#c78cff' },
        { id: 'value', label: 'element / size', swatchKind: 'colorBox', color: '#b6f8b6' },
        { id: 'pointer', label: 'C pointer', swatchKind: 'colorBox', color: '#91f4f4' },
        { id: 'read', label: 'pointer read', swatchKind: 'dot', color: '#00b843' },
        { id: 'write', label: 'pointer write / free', swatchKind: 'dot', color: '#e60000' }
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

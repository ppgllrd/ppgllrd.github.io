(function (root) {
  const domain = root.AlgoStruct.domains.linkedlist;
  domain.descriptor = {
    id: 'linkedlist',
    shortLabel: 'LinkedList',
    fullTitle: 'LinkedList · Java Linked List',
    subtitle: 'Indexed linked-list operations and iterator reference assignments',
    drawerTitle: 'List State',
    defaultStatus: 'Ready. Wheel/Pinch to Zoom, Drag to Pan, Click node to copy Element & Index.',
    helpTitle: 'LinkedList',
    getLegendItems() {
      return [
        { id: 'list', label: 'list / iterator reference', swatchKind: 'colorBox', colorKey: 'HANDLE_BG' },
        { id: 'node', label: 'node reference', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'value', label: 'element / size', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'idle', label: 'normal reference', swatchKind: 'line', colorKey: 'PTR_BLUE' },
        { id: 'read', label: 'reference read', swatchKind: 'line', colorKey: 'GREEN' },
        { id: 'write', label: 'reference write', swatchKind: 'line', colorKey: 'RED' },
        { id: 'gc', label: 'Garbage Collected', swatchKind: 'symbol', symbol: '×', colorKey: 'RED' }
      ];
    },
    helpSections: [
      { title: 'Data Structure', paragraphs: [
        'A LinkedList stores a sequence of node objects with element and next references. The list stores first, last and size.',
        'A node that is no longer reachable from active references may be reclaimed by Java garbage collection.'
      ] },
      { title: 'Iterator', paragraphs: [
        'LinkedListIterator starts at first and advances its current reference to current.next until it is null.'
      ] },
      { title: 'Operations & Complexity', bullets: [
        { lead: 'Append / Prepend:', text: 'Insert at the end or beginning.', complexity: 'O(1)' },
        { lead: 'Insert / Delete:', text: 'Insert or remove at an index.', complexity: 'O(n)' },
        { lead: 'Get / Set:', text: 'Access or replace at an index; the last index uses last directly.', complexity: 'O(n), O(1) at last' },
        { lead: 'Iterate:', text: 'Visit every element with LinkedListIterator.', complexity: 'O(n)' },
        { lead: 'Clear / Empty:', text: 'Reset first, last and size.', complexity: 'O(1)' }
      ] }
    ]
  };
})(globalThis);

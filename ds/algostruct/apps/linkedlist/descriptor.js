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
        { id: 'list', label: 'list / iterator reference', swatchKind: 'colorBox', color: '#C78CFF', borderColor: '#8D35C9' },
        { id: 'node', label: 'node reference', swatchKind: 'colorBox', color: '#91F4F4', borderColor: '#1565C0' },
        { id: 'value', label: 'element / size', swatchKind: 'colorBox', color: '#B6F8B6', borderColor: '#66BB6A' },
        { id: 'read', label: 'reference read', swatchKind: 'dot', color: '#00B843' },
        { id: 'write', label: 'reference write / garbage collection', swatchKind: 'dot', color: '#E60000' }
      ];
    },
    helpSections: [
      { title: 'Data Structure', paragraphs: [
        'A LinkedList stores an ordered sequence of node objects with element and next references. The list stores first, last and size.',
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

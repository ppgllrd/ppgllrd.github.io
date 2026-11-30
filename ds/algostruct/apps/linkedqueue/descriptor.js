(function (root) {
  const domain = root.AlgoStruct.domains.linkedqueue;
  domain.descriptor = {
    id: 'linkedqueue',
    shortLabel: 'LinkedQueue',
    fullTitle: 'LinkedQueue · Linked FIFO Queue',
    subtitle: 'Enqueue and dequeue Java nodes with first and last references',
    drawerTitle: 'Queue State',
    defaultStatus: 'Ready. Wheel/Pinch to Zoom, Drag to Pan, Click node to copy Element.',
    helpTitle: 'LinkedQueue',
    getLegendItems() {
      return [
        { id: 'queue', label: 'queue reference', swatchKind: 'colorBox', color: '#C78CFF', borderColor: '#8D35C9' },
        { id: 'node', label: 'node reference', swatchKind: 'colorBox', color: '#91F4F4', borderColor: '#1565C0' },
        { id: 'value', label: 'element / size', swatchKind: 'colorBox', color: '#B6F8B6', borderColor: '#66BB6A' },
        { id: 'read', label: 'reference read', swatchKind: 'dot', color: '#00B843' },
        { id: 'write', label: 'reference write / garbage collection', swatchKind: 'dot', color: '#E60000' }
      ];
    },
    helpSections: [
      { title: 'Data Structure', paragraphs: [
        'A LinkedQueue stores elements in FIFO order. The queue keeps first and last node references and a size; each node holds an element reference and a next reference.',
        'A node that is no longer reachable from active references may be reclaimed by Java garbage collection.'
      ] },
      { title: 'Operations & Complexity', bullets: [
        { lead: 'Enqueue:', text: 'Adds a node at the rear.', complexity: 'O(1)' },
        { lead: 'Dequeue:', text: 'Removes the front node, resetting last when the queue becomes empty.', complexity: 'O(1)' },
        { lead: 'First:', text: 'Reads the front element without removing it.', complexity: 'O(1)' },
        { lead: 'Clear / Empty:', text: 'Reset first, last and size.', complexity: 'O(1)' }
      ] }
    ]
  };
})(globalThis);

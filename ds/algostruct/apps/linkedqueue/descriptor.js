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
        { id: 'queue', label: 'queue reference', swatchKind: 'colorBox', colorKey: 'HANDLE_BG' },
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

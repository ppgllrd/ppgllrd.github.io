(function (root) {
  const stack = root.AlgoStruct.domains.linkedstack;
  stack.descriptor = {
    id: 'linkedstack',
    shortLabel: 'LinkedStack',
    fullTitle: 'LinkedStack · Linked LIFO Stack',
    subtitle: 'Push, pop and inspect a Java linked stack with reference assignments and garbage collection',
    drawerTitle: 'Stack State',
    defaultStatus: 'Ready. Wheel/Pinch to Zoom, Drag to Pan, Click node to copy Element.',
    helpTitle: 'LinkedStack',
    getLegendItems() {
      return [
        { id: 'stack', label: 'stack reference', swatchKind: 'colorBox', color: '#C78CFF', borderColor: '#8D35C9' },
        { id: 'node', label: 'node reference', swatchKind: 'colorBox', color: '#91F4F4', borderColor: '#1565C0' },
        { id: 'element', label: 'element / size', swatchKind: 'colorBox', color: '#B6F8B6', borderColor: '#66BB6A' },
        { id: 'read', label: 'reference read', swatchKind: 'dot', color: '#00B843' },
        { id: 'write', label: 'reference write / garbage collection', swatchKind: 'dot', color: '#E60000' }
      ];
    },
    helpSections: [
      { title: 'Data Structure', paragraphs: ['A linked stack stores a top reference and a size. Each node references its element and the next node.'] },
      { title: 'Operations', bullets: [
        { lead: 'Push, Pop, Top:', text: 'Operate at the top of the stack.', complexity: 'O(1)' },
        { lead: 'Clear:', text: 'Drops the top reference; unreachable nodes can be reclaimed by Java garbage collection.', complexity: 'O(1)' }
      ] }
    ]
  };
})(globalThis);

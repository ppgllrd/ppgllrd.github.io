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
        { id: 'stack', label: 'stack reference', swatchKind: 'colorBox', colorKey: 'HANDLE_BG' },
        { id: 'node', label: 'node reference', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'element', label: 'element / size', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'idle', label: 'normal reference', swatchKind: 'line', colorKey: 'PTR_BLUE' },
        { id: 'read', label: 'reference read', swatchKind: 'line', colorKey: 'GREEN' },
        { id: 'write', label: 'reference write', swatchKind: 'line', colorKey: 'RED' },
        { id: 'gc', label: 'Garbage Collected', swatchKind: 'symbol', symbol: '×', colorKey: 'RED' }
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

(function (root) {
  const stack = root.AlgoStruct.domains.linkedstack;
  stack.descriptor = {
    id: 'linkedstack',
    shortLabel: 'LinkedStack',
    fullTitle: 'LinkedStack<T> · Linked LIFO Stack',
    subtitle: 'Generic linked LIFO stack with top and size fields, O(1) push/pop/top reference updates, and garbage-collected nodes',
    drawerTitle: 'Stack State',
    defaultStatus: 'Ready. Wheel/Pinch to Zoom, Drag to Pan, Click node to copy Element.',
    helpTitle: 'LinkedStack<T>',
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
      {
        title: 'Data Structure',
        paragraphs: [
          'LinkedStack<T> is a generic Last-In, First-Out (LIFO) stack backed by a singly linked chain of nodes. The stack object maintains a top reference and a size counter.',
          'Each Node<T> holds a reference to an element of type T and a next reference to the node beneath it.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Empty():', text: 'Creates an empty stack with top = null and size = 0.', complexity: 'O(1)' },
          { lead: 'Push(x):', text: 'Allocates a new node pointing to top, sets top = newNode, and increments size.', complexity: 'O(1)' },
          { lead: 'Pop():', text: 'Advances top = top.next, decrements size, and leaves the old top node unreferenced.', complexity: 'O(1)' },
          { lead: 'Top():', text: 'Reads top.element without modifying the stack.', complexity: 'O(1)' },
          { lead: 'Clear():', text: 'Sets top = null and size = 0 so the entire chain becomes unreachable.', complexity: 'O(1)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Dynamic node allocation:', text: 'Each Push allocates only one Node<T> without capacity limits or array resizing.' },
          { lead: 'Garbage collection (×):', text: 'When Pop or Clear updates top, unlinked nodes become unreachable from active references and are reclaimed by GC.' }
        ]
      }
    ]
  };
})(globalThis);

(function (root) {
  const domain = root.AlgoStruct.domains.linkedlist;
  domain.descriptor = {
    id: 'linkedlist',
    shortLabel: 'LinkedList',
    fullTitle: 'LinkedList<T> · Singly Linked List',
    subtitle: 'Generic indexed linked list with first, last, and size fields, O(1) ends, sequential traversal, and Iterator support',
    drawerTitle: 'List State',
    defaultStatus: 'Ready. Wheel/Pinch to Zoom, Drag to Pan, Click node to copy Element & Index.',
    helpTitle: 'LinkedList<T>',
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
      {
        title: 'Data Structure',
        paragraphs: [
          'LinkedList<T> is a generic indexed list backed by a singly linked sequence of Node<T> objects storing references to elements of type T and next.',
          'The list header keeps first, last, and size so both ends can be accessed directly without scanning the whole chain.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Empty():', text: 'Creates an empty list with first = null, last = null, and size = 0.', complexity: 'O(1)' },
          { lead: 'Append(x) / Prepend(x):', text: 'Links a new node at last or before first and updates size.', complexity: 'O(1)' },
          { lead: 'Insert(i, x) / Delete(i):', text: 'Traverses from first to index i − 1 (using O(1) shortcut at index 0 or end) and rewires next pointers.', complexity: 'O(n)' },
          { lead: 'Get(i) / Set(i, x):', text: 'Reads or replaces the element reference at index i; accessing index size − 1 jumps directly via last.', complexity: 'O(n), O(1) at last' },
          { lead: 'Iterate():', text: 'Walks the chain from first to null using an Iterator holding current.', complexity: 'O(n)' },
          { lead: 'Clear():', text: 'Resets first = null, last = null, and size = 0.', complexity: 'O(1)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Linked nodes & Iterator:', text: 'Nodes are linked dynamically in heap memory; LinkedListIterator maintains a single current reference advancing via current.next.' },
          { lead: 'Garbage collection (×):', text: 'Nodes unlinked by Delete or abandoned by Clear lose all references and are reclaimed by GC.' }
        ]
      }
    ]
  };
})(globalThis);

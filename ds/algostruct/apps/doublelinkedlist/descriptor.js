(function (root) {
  const domain = (root.AlgoStruct.domains.doublelinkedlist = root.AlgoStruct.domains.doublelinkedlist || {});
  domain.descriptor = {
    id: 'doublelinkedlist',
    shortLabel: 'DoubleLinkedList',
    fullTitle: 'DoubleLinkedList<T> · Doubly Linked List',
    subtitle: 'Generic doubly linked list with first, last, and size fields, O(1) ends, bidirectional traversal, and Iterator support',
    drawerTitle: 'List State',
    defaultStatus: 'Ready. Wheel/Pinch to Zoom, Drag to Pan, Click node to copy Element & Index.',
    helpTitle: 'DoubleLinkedList<T>',
    getLegendItems() {
      return [
        { id: 'list', label: 'list / iterator reference', swatchKind: 'colorBox', colorKey: 'HANDLE_BG' },
        { id: 'node', label: 'node reference', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'value', label: 'element / size', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'idle', label: 'normal reference', swatchKind: 'line', colorKey: 'PTR_BLUE' },
        { id: 'read', label: 'reference read', swatchKind: 'line', colorKey: 'GREEN' },
        { id: 'write', label: 'reference write', swatchKind: 'line', colorKey: 'RED' },
        { id: 'dangling', label: 'dangling reference', swatchKind: 'line', colorKey: 'DANGLING' },
        { id: 'gc', label: 'Garbage Collected', swatchKind: 'symbol', symbol: '×', colorKey: 'RED' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'DoubleLinkedList<T> is a generic indexed sequence backed by doubly linked Node<T> heap objects, each maintaining previous, element (reference of type T), and next pointers.',
          'The list header keeps first, last, and size so both ends can be accessed in O(1), while indexed operations traverse from the closer boundary (first if i < size / 2, last if i ≥ size / 2).'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Empty():', text: 'Creates an empty doubly linked list with first = null, last = null, and size = 0.', complexity: 'O(1)' },
          { lead: 'Append(x) / Prepend(x):', text: 'Allocates a new node and links it directly at last or before first in O(1).', complexity: 'O(1)' },
          { lead: 'Insert(i, x):', text: 'Traverses from the closer end to index i, inserts the new node by rewiring previous and next pointers, and increments size.', complexity: 'O(n), O(1) at ends' },
          { lead: 'Get(i) / Set(i, x):', text: 'Reads or replaces the element reference at index i after bidirectional half-search, with instant O(1) access at index 0 or size − 1.', complexity: 'O(n), O(1) at ends' },
          { lead: 'Delete(i):', text: 'Locates the node at index i, unlinks its previous and next connections via arched bypass references, and reclaims the node with Java GC.', complexity: 'O(n), O(1) at ends' },
          { lead: 'Iterate():', text: 'Walks the doubly linked chain from first to null using DoubleLinkedListIterator.', complexity: 'O(n)' },
          { lead: 'Clear():', text: 'Unlinks first and last references and resets size to 0; all unlinked nodes are collected by Java GC.', complexity: 'O(1)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'Doubly linked nodes & Iterator:', text: 'Nodes are allocated on the heap with antiparallel previous and next pointers; DoubleLinkedListIterator maintains a cursor advancing via current.next.' },
          { lead: 'Garbage collection (×) & dangling links:', text: 'Nodes unlinked by Delete or abandoned by Clear lose all incoming references and are reclaimed by Java GC. As Clear reclaims nodes front-to-back, the next node keeps its previous pointer as a dangling reference until it is also reclaimed.' }
        ]
      }
    ]
  };
})(globalThis);

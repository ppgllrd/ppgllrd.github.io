(function (root) {
  const domain = (root.AlgoStruct.domains.circulardoublelinkedlist = root.AlgoStruct.domains.circulardoublelinkedlist || {});
  domain.descriptor = {
    id: 'circulardoublelinkedlist',
    shortLabel: 'CircularDoubleLinkedList',
    fullTitle: 'CircularDoubleLinkedList<T> · Circular Doubly Linked List',
    subtitle: 'Generic circular doubly linked list with first and size fields (tail via first.previous), wrap-around prev/next links, O(1) ends, bidirectional traversal, and Iterator support',
    drawerTitle: 'List State',
    defaultStatus: 'Ready. Wheel/Pinch to Zoom, Drag to Pan, Click node to copy Element & Index.',
    helpTitle: 'CircularDoubleLinkedList<T>',
    getLegendItems() {
      return [
        { id: 'list', label: 'list / iterator reference', swatchKind: 'colorBox', colorKey: 'HANDLE_BG' },
        { id: 'node', label: 'node reference', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'value', label: 'element / size', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'idle', label: 'normal / wrap-around reference', swatchKind: 'line', colorKey: 'PTR_BLUE' },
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
          'CircularDoubleLinkedList<T> is a generic indexed sequence backed by doubly linked Node<T> heap objects arranged in a closed ring, where first.previous points to the last node and the last node’s next points back to first (a single node points both links to itself).',
          'Because the ring makes the tail reachable via first.previous in O(1), the list header only stores first and size — no redundant last field is needed. Indexed operations still traverse from the closer boundary: list.first forward if i < size / 2, or list.first.previous backward if i ≥ size / 2.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Empty():', text: 'Creates an empty circular doubly linked list with first = null and size = 0.', complexity: 'O(1)' },
          { lead: 'Append(x) / Prepend(x):', text: 'Allocates a new node, locates the tail through first.previous in O(1), rewires adjacent and wrap-around links, and updates first only when prepending or inserting into an empty list.', complexity: 'O(1)' },
          { lead: 'Insert(i, x):', text: 'Traverses from first or first.previous to index i, links the new node between previous and current, and increments size.', complexity: 'O(n), O(1) at ends' },
          { lead: 'Get(i) / Set(i, x):', text: 'Reads or replaces the element reference at index i after bidirectional traversal, with O(1) access at index 0 (first) and size − 1 (first.previous).', complexity: 'O(n), O(1) at ends' },
          { lead: 'Delete(i):', text: 'Unlinks the node at index i (using first.previous directly when i = size − 1), maintains the circular ring (or collapses to self-loop/empty), and reclaims the node with Java GC.', complexity: 'O(n), O(1) at ends' },
          { lead: 'Iterate():', text: 'Traverses exactly size elements around the ring starting at first using CircularDoubleLinkedListIterator, stopping when count == size.', complexity: 'O(n)' },
          { lead: 'Clear():', text: 'Sets first to null and resets size to 0; the detached cycle is unreachable and collected by Java GC.', complexity: 'O(1)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          { lead: 'No redundant last pointer:', text: 'With circular links, keeping a separate last pointer duplicates first.previous. Omitting it reduces the header object to two fields while preserving O(1) tail access and bidirectional traversal.' },
          { lead: 'Garbage collection (×) & dangling links:', text: 'Even though nodes reference one another in a cycle, Clear makes the entire ring unreachable from list, so tracing Java GC reclaims every node. As nodes are collected sequentially, remaining pointers into reclaimed nodes become dangling.' }
        ]
      }
    ]
  };
})(globalThis);

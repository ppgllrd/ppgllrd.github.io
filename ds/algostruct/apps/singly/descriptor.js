(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const singly = (domains.singly = domains.singly || {});

  singly.descriptor = {
    id: 'singly',
    shortLabel: 'Singly Linked List (C)',
    fullTitle: 'Singly Linked List (C) · Heap Nodes & Pointers',
    subtitle: 'C singly linked list of integers represented solely by p_first, with step-by-step malloc/free node lifecycle and dangling pointer detection',
    drawerTitle: 'List State',
    defaultStatus: 'Ready. Wheel/Pinch to Zoom, Drag to Pan, Click node to copy value & index.',
    helpTitle: 'Singly Linked List (C)',
    getLegendItems() {
      return [
        { id: 'sll-val', label: 'element / size', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'sll-uninit', label: 'uninitialized pointer', swatchKind: 'ptrBox' },
        { id: 'sll-null', label: 'null pointer (no arrow)', swatchKind: 'ptrNull' },
        { id: 'sll-init', label: 'initialized pointer', swatchKind: 'ptrArrow' },
        { id: 'sll-idle', label: 'idle / normal reference', swatchKind: 'line', colorKey: 'PTR_BLUE' },
        { id: 'sll-read', label: 'read / traversal / source', swatchKind: 'line', colorKey: 'GREEN' },
        { id: 'sll-write', label: 'write / modified target', swatchKind: 'line', colorKey: 'RED' },
        { id: 'sll-dangling', label: 'dangling pointer', swatchKind: 'line', colorKey: 'DANGLING' },
        { id: 'free', label: 'freed node', swatchKind: 'symbol', symbol: '×', colorKey: 'RED' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'A C singly linked list of int values implemented as a chain of heap-allocated nodes. Each node stores an integer element field and a p_next pointer (or NULL at the tail).',
          'The list itself is represented solely by a single pointer p_first to the first node (or NULL when empty), with no tail pointer or cached size counter.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'New:', text: 'Initializes an empty list with p_first = NULL.', complexity: 'O(1)' },
          { lead: 'Prepend(x):', text: 'Allocates a node with malloc and updates p_first directly.', complexity: 'O(1)' },
          { lead: 'Append(x):', text: 'Traverses from p_first to the tail with p_last and links the new node.', complexity: 'O(n)' },
          { lead: 'Insert(i, x) / Sorted Insert(x):', text: 'Traverses with p_previous and p_current to locate the insertion point and re-link nodes.', complexity: 'O(n)' },
          { lead: 'Get(i) / Set(i, x):', text: 'Walks i steps from p_first to read or overwrite node.element.', complexity: 'O(n)' },
          { lead: 'Delete(i):', text: 'Unlinks the node at index i, frees it with free(), and updates links.', complexity: 'O(n)' },
          { lead: 'Size():', text: 'Traverses the chain from p_first until NULL to count nodes.', complexity: 'O(n)' },
          { lead: 'Clear():', text: 'Iteratively frees every heap node and sets p_first = NULL.', complexity: 'O(n)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Pointer states:',
            text: 'Uninitialized pointer boxes are empty inside; NULL pointers display a centered dot without an arrow; initialized pointers display a centered dot and an arrow to their target node.'
          },
          {
            lead: 'Heap vs. local pointers:',
            text: 'Nodes remain allocated on the heap until explicitly freed with free(). Local pointers (p_current, p_previous, p_last, p_delete, p_node) vanish when the operation returns.'
          },
          {
            lead: 'Dangling pointers (orange):',
            text: 'A pointer still holding the address of a freed node is dangling and must be reassigned or set to NULL before dereferencing.'
          }
        ]
      }
    ]
  };
})(globalThis);

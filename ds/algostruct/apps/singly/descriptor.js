(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const singly = (domains.singly = domains.singly || {});

  singly.descriptor = {
    id: 'singly',
    shortLabel: 'Singly Linked List',
    fullTitle: 'Singly Linked List · C-Style Memory & Pointers',
    subtitle: 'Step-by-step C pointer assignments, heap node lifecycle & dangling references',
    drawerTitle: 'List State',
    defaultStatus: 'Ready. Wheel/Pinch to Zoom, Drag to Pan, Click node to copy value & index.',
    helpTitle: 'Singly Linked List (C-Style Memory & Pointers)',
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
          'A singly linked list is a chain of heap-allocated nodes. Each node stores an element field and a p_next pointer (or NULL at the tail). The list itself is represented solely by p_first (a pointer to the first node, or NULL when empty).'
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
            lead: 'Reference colors:',
            text: 'Blue indicates an idle reference, green highlights a pointer/value being read or traversed (source), and red highlights a pointer/field being written (target).'
          },
          {
            lead: 'Heap vs. Local stack pointers:',
            text: 'Nodes stay on the heap until explicitly freed. Local pointers (p_current, p_previous, p_last, p_delete, p_node) are deallocated when the operation returns.'
          },
          {
            lead: 'Dangling pointer (orange):',
            text: 'Still holds the address of a freed node; accessing it is invalid until reassigned or cleared.'
          }
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'New:', text: 'Empty list (p_first = NULL)', complexity: 'O(1)' },
          { lead: 'Prepend:', text: 'Allocates node and updates p_first', complexity: 'O(1)' },
          { lead: 'Append:', text: 'Traverses from p_first to the tail with p_last and links the new node', complexity: 'O(n)' },
          { lead: 'Insert / Sorted Insert / Delete:', text: 'Traverses with p_previous and p_current and updates links', complexity: 'O(n)' },
          { lead: 'Get / Set / Size:', text: 'Traverses from p_first to index i or NULL', complexity: 'O(n)' },
          { lead: 'Clear:', text: 'Frees every heap node sequentially, then sets p_first = NULL', complexity: 'O(n)' }
        ]
      }
    ]
  };
})(globalThis);

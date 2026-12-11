(function (root) {
  const domain = root.AlgoStruct.domains.clinkedlist;
  domain.descriptor = {
    id: 'clinkedlist', shortLabel: 'LinkedList (C)',
    fullTitle: 'LinkedList (C) · First, Last & Size Struct',
    subtitle: 'C integer linked list maintaining p_first, p_last, and size for O(1) ends, indexed traversal, and explicit node deallocation',
    drawerTitle: 'List State', defaultStatus: 'Sample C LinkedList initialized.',
    helpTitle: 'LinkedList (C)',
    getLegendItems() {
      return [
        { id: 'struct', label: 'list structure', swatchKind: 'colorBox', colorKey: 'HANDLE_BG' },
        { id: 'value', label: 'element / size', swatchKind: 'colorBox', colorKey: 'NODE_VAL_BG' },
        { id: 'pointer', label: 'C pointer', swatchKind: 'colorBox', colorKey: 'NODE_PTR_BG' },
        { id: 'idle', label: 'normal pointer', swatchKind: 'line', colorKey: 'PTR_BLUE' },
        { id: 'read', label: 'pointer read', swatchKind: 'line', colorKey: 'GREEN' },
        { id: 'write', label: 'pointer write', swatchKind: 'line', colorKey: 'RED' },
        { id: 'free', label: 'freed node', swatchKind: 'symbol', symbol: '×', colorKey: 'RED' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'A C linked list of int values backed by a header struct storing p_first (pointer to first node), p_last (pointer to last node), and size (number of elements).',
          'Each heap-allocated node stores an integer element field and a p_next pointer to the successor node (NULL at the tail).'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'New:', text: 'Allocates an empty list header with p_first = NULL, p_last = NULL, and size = 0.', complexity: 'O(1)' },
          { lead: 'Append(x):', text: 'Links a new node after p_last and updates p_last and size.', complexity: 'O(1)' },
          { lead: 'Prepend(x):', text: 'Links a new node at p_first (also updating p_last if empty) and increments size.', complexity: 'O(1)' },
          { lead: 'Insert(i, x):', text: 'Traverses to index i − 1 (or delegates to prepend/append at ends) and inserts the node.', complexity: 'O(n)' },
          { lead: 'Get(i) / Set(i, x):', text: 'Traverses from p_first to index i; accesses p_last directly when i == size − 1.', complexity: 'O(n), O(1) at last' },
          { lead: 'Delete(i):', text: 'Unlinks and frees the node at index i, updating p_first, p_last, and size.', complexity: 'O(n)' },
          { lead: 'Clear():', text: 'Frees every heap node in sequence and resets p_first = NULL, p_last = NULL, and size = 0.', complexity: 'O(n)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Header struct & heap nodes:',
            text: 'Nodes live on the heap and are reclaimed explicitly with free(). Keeping p_last and size in the header avoids linear scans for append or tail queries.'
          },
          {
            lead: 'Dangling pointers:',
            text: 'During clear or delete, p_first or p_last temporarily point to freed memory (orange) until reassigned to NULL or the next node.'
          }
        ]
      }
    ]
  };
})(globalThis);

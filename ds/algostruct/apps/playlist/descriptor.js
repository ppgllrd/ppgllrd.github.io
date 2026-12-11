(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const playlist = (domains.playlist = domains.playlist || {});

  playlist.descriptor = {
    id: 'playlist',
    shortLabel: 'Doubly Linked PlayList (C)',
    fullTitle: 'PlayList (C) · Doubly Linked List',
    subtitle: 'C doubly linked song playlist with p_prev/p_next pointers, p_first, p_playing cursor, bidirectional navigation, and bubble sort',
    drawerTitle: 'PlayList State',
    defaultStatus: 'Ready. Click node to copy Target, right-click to copy Song.',
    helpTitle: 'Doubly Linked PlayList (C)',
    getLegendItems() {
      return [
        { id: 'song', label: 'songName', swatchKind: 'colorBox', colorKey: 'WARM_CELL_BG' },
        { id: 'plist', label: 'pointer to PlayList', swatchKind: 'colorBox', colorKey: 'HANDLE_BG' },
        { id: 'uninit', label: 'uninitialized pointer', swatchKind: 'ptrBox' },
        { id: 'null', label: 'null pointer (no arrow)', swatchKind: 'ptrNull' },
        { id: 'init', label: 'initialized pointer', swatchKind: 'ptrArrow' },
        { id: 'idle', label: 'idle / normal reference', swatchKind: 'line', colorKey: 'PTR_BLUE' },
        { id: 'read', label: 'read / traversal / source', swatchKind: 'line', colorKey: 'GREEN' },
        { id: 'write', label: 'write / modified target', swatchKind: 'line', colorKey: 'RED' },
        { id: 'dangling', label: 'dangling pointer', swatchKind: 'line', colorKey: 'DANGLING' },
        { id: 'free', label: 'freed node', swatchKind: 'symbol', symbol: '×', colorKey: 'RED' }
      ];
    },
    helpSections: [
      {
        title: 'Data Structure',
        paragraphs: [
          'A C doubly linked list implementing a song playlist. Each heap node stores a songName string along with two pointers: p_prev (to the preceding node) and p_next (to the following node).',
          'The PlayList header struct stores p_first (head of the list) and p_playing (cursor pointing to the currently active song, or NULL).'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'New:', text: 'Initializes an empty PlayList with p_first = NULL and p_playing = NULL.', complexity: 'O(1)' },
          { lead: 'Insert front(s) / Delete front():', text: 'Allocates or frees the head node and updates p_first and p_prev/p_next links.', complexity: 'O(1)' },
          { lead: 'Insert end(s) / Insert in order(s):', text: 'Traverses from p_first to the tail or alphabetical insertion position.', complexity: 'O(n)' },
          { lead: 'Insert after(t, s) / Insert before(t, s):', text: 'Searches for target song t and splices a new node using both p_prev and p_next pointers.', complexity: 'O(n)' },
          { lead: 'Delete song(t):', text: 'Finds song t, repairs its neighbors’ p_prev/p_next pointers (updating p_playing if needed), and frees the node.', complexity: 'O(n)' },
          { lead: 'Previous() / Next() / Playing song():', text: 'Moves or inspects p_playing directly via p_prev or p_next.', complexity: 'O(1)' },
          { lead: 'Print() / Delete all():', text: 'Traverses every node from p_first to print songs or free all heap nodes.', complexity: 'O(n)' },
          { lead: 'Sort():', text: 'Bubble-sorts nodes alphabetically by songName across multiple passes.', complexity: 'O(n²)' }
        ]
      },
      {
        title: 'Memory Concepts',
        bullets: [
          {
            lead: 'Bidirectional heap links:',
            text: 'Every node maintains symmetric p_prev and p_next pointers (NULL at the ends), allowing O(1) backward and forward cursor movement.'
          },
          {
            lead: 'Heap allocation & dangling pointers:',
            text: 'Removing a song frees its heap node with free() (×); pointers still referencing a freed node appear in orange (dangling) until reassigned or set to NULL.'
          }
        ]
      }
    ]
  };
})(globalThis);

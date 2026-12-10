(function (root) {
  const AlgoStruct = (root.AlgoStruct = root.AlgoStruct || {});
  const domains = (AlgoStruct.domains = AlgoStruct.domains || {});
  const playlist = (domains.playlist = domains.playlist || {});

  playlist.descriptor = {
    id: 'playlist',
    shortLabel: 'Doubly Linked PlayList',
    fullTitle: 'PlayList · Doubly Linked List',
    subtitle: 'Step-by-step C pointer semantics, malloc/free lifecycle & dangling references',
    drawerTitle: 'PlayList State',
    defaultStatus: 'Ready. Click node to copy Target, right-click to copy Song.',
    helpTitle: 'Doubly Linked PlayList',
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
          'The playlist is implemented as a doubly linked list. Each node stores songName, p_prev, and p_next. The PlayList struct stores p_first and p_playing.'
        ]
      },
      {
        title: 'Operations & Complexity',
        bullets: [
          { lead: 'Insert front / Delete front:', text: 'Constant-time head update', complexity: 'O(1)' },
          { lead: 'Insert end / in order / after / before / Delete song:', text: 'Linear pointer traversal', complexity: 'O(n)' },
          { lead: 'Previous / Next / Playing song:', text: 'Direct p_playing navigation', complexity: 'O(1)' },
          { lead: 'Sort:', text: 'Bubble-sorts song names across passes', complexity: 'O(n²)' }
        ]
      },
      {
        title: 'Pointer Tracing & Controls',
        bullets: [
          {
            lead: '4-Phase Assignment:',
            text: 'Every pointer write highlights read sources (green), flashes the target, commits the write (red), and restores colors.'
          },
          {
            lead: 'Step-by-step Mode:',
            text: 'Pauses at each logical algorithm step while automatically running layout alignment shifts.'
          }
        ]
      }
    ]
  };
})(globalThis);

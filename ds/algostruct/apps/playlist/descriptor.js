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
        { id: 'song', label: 'songName', swatchKind: 'colorBox', color: '#FFF59D', borderColor: '#D4B106' },
        { id: 'plist', label: 'pointer to PlayList', swatchKind: 'colorBox', color: '#C78CFF', borderColor: '#8D35C9' },
        { id: 'uninit', label: 'uninitialized pointer', swatchKind: 'ptrBox' },
        { id: 'null', label: 'null pointer (no arrow)', swatchKind: 'ptrNull' },
        { id: 'init', label: 'initialized pointer', swatchKind: 'ptrArrow' },
        { id: 'idle', label: 'idle / normal reference', swatchKind: 'dot', color: '#1565C0' },
        { id: 'read', label: 'read / traversal / source', swatchKind: 'dot', color: '#00B843' },
        { id: 'write', label: 'write / modified target', swatchKind: 'dot', color: '#E60000' },
        { id: 'dangling', label: 'dangling pointer', swatchKind: 'dot', color: '#EF6C00' }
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
